import OpenAI from "openai";
import { db, executionsTable, executionLogsTable, agentsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./logger";
import { runTool } from "./tools";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

async function addLog(
  executionId: number,
  iteration: number,
  type: "plan" | "tool_call" | "tool_result" | "reflection" | "error" | "complete",
  tool: string | null,
  input: string | null,
  output: string | null,
) {
  await db.insert(executionLogsTable).values({
    executionId,
    iteration,
    type,
    tool,
    input,
    output,
  });
}

async function planner(goal: string, history: Array<{ action: { tool: string; input: unknown }; result: unknown }>) {
  const res = await openai.chat.completions.create({
    model: "gpt-5-mini",
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `You are an autonomous agent planner. Given a goal and history of past actions, determine the next action.

Available tools: web_search, analyze_data, summarize, generate_report, complete

ALWAYS respond in valid JSON:
{
  "next_action": {
    "tool": "tool_name",
    "input": { "query": "..." }
  },
  "reasoning": "brief explanation of why this action"
}

When the goal is accomplished, use tool "complete" with input { "result": "final answer/summary" }.
Do NOT repeat an action that already produced a good result. Move toward completion.`,
      },
      {
        role: "user",
        content: JSON.stringify({ goal, history }),
      },
    ],
  });

  const content = res.choices[0].message.content;
  if (!content) throw new Error("No response from planner");

  try {
    return JSON.parse(content) as {
      next_action: { tool: string; input: Record<string, unknown> };
      reasoning: string;
    };
  } catch {
    throw new Error(`Invalid JSON from planner: ${content}`);
  }
}

async function reflect(
  goal: string,
  iteration: number,
  result: unknown,
  history: Array<{ action: { tool: string; input: unknown }; result: unknown }>,
): Promise<{ should_continue: boolean; reasoning: string }> {
  const res = await openai.chat.completions.create({
    model: "gpt-5-nano",
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `You are a reflection agent. Evaluate if the goal has been achieved.
Respond in JSON: { "should_continue": boolean, "reasoning": "brief explanation" }
Set should_continue to false if: the goal is accomplished, the last action was "complete", or we're stuck in a loop.`,
      },
      {
        role: "user",
        content: JSON.stringify({ goal, iteration, latestResult: result, historyLength: history.length }),
      },
    ],
  });

  const content = res.choices[0].message.content;
  if (!content) return { should_continue: false, reasoning: "No response from reflection" };

  try {
    return JSON.parse(content) as { should_continue: boolean; reasoning: string };
  } catch {
    return { should_continue: false, reasoning: "Could not parse reflection" };
  }
}

// Map of active execution abort controllers
const activeExecutions = new Map<number, boolean>();

export function stopExecution(executionId: number) {
  activeExecutions.set(executionId, true); // mark as stop requested
}

export async function runAgent(executionId: number, agentId: number, input: string, tools: string[], maxIterations: number) {
  activeExecutions.set(executionId, false);

  try {
    // Mark execution as running
    await db
      .update(executionsTable)
      .set({ status: "running", startedAt: new Date() })
      .where(eq(executionsTable.id, executionId));

    // Mark agent as running
    await db.update(agentsTable).set({ status: "running" }).where(eq(agentsTable.id, agentId));

    const history: Array<{ action: { tool: string; input: unknown }; result: unknown }> = [];
    let finalResult = "";

    for (let iteration = 0; iteration < maxIterations; iteration++) {
      // Check if stop was requested
      if (activeExecutions.get(executionId)) {
        await db
          .update(executionsTable)
          .set({ status: "stopped", completedAt: new Date(), iterations: iteration })
          .where(eq(executionsTable.id, executionId));
        await db.update(agentsTable).set({ status: "stopped" }).where(eq(agentsTable.id, agentId));
        await addLog(executionId, iteration, "complete", null, null, "Execution stopped by user");
        activeExecutions.delete(executionId);
        return;
      }

      // Plan next action
      let plan: { next_action: { tool: string; input: Record<string, unknown> }; reasoning: string };
      try {
        plan = await planner(input, history);
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        await addLog(executionId, iteration, "error", null, null, `Planner error: ${errMsg}`);
        throw err;
      }

      await addLog(executionId, iteration, "plan", null, JSON.stringify({ reasoning: plan.reasoning }), `Next: ${plan.next_action.tool}`);

      // If done
      if (plan.next_action.tool === "complete") {
        finalResult = String((plan.next_action.input as { result: string }).result ?? "Task completed");
        await addLog(executionId, iteration, "complete", null, null, finalResult);
        break;
      }

      // Only run allowed tools
      const toolToRun = tools.includes(plan.next_action.tool) ? plan.next_action.tool : "analyze_data";

      await addLog(executionId, iteration, "tool_call", toolToRun, JSON.stringify(plan.next_action.input), null);

      let toolResult: unknown;
      try {
        toolResult = await runTool(toolToRun, plan.next_action.input);
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        toolResult = { error: errMsg };
        await addLog(executionId, iteration, "error", toolToRun, null, errMsg);
      }

      await addLog(executionId, iteration, "tool_result", toolToRun, null, JSON.stringify(toolResult).slice(0, 2000));

      history.push({ action: { tool: toolToRun, input: plan.next_action.input }, result: toolResult });

      // Reflect
      let reflection: { should_continue: boolean; reasoning: string };
      try {
        reflection = await reflect(input, iteration, toolResult, history);
      } catch {
        reflection = { should_continue: true, reasoning: "Reflection failed, continuing" };
      }

      await addLog(executionId, iteration, "reflection", null, null, reflection.reasoning);

      if (!reflection.should_continue) {
        if (!finalResult) {
          finalResult = `Completed after ${iteration + 1} iterations. ${reflection.reasoning}`;
        }
        break;
      }

      // Update iteration count
      await db
        .update(executionsTable)
        .set({ iterations: iteration + 1 })
        .where(eq(executionsTable.id, executionId));
    }

    if (!finalResult) {
      finalResult = `Reached maximum iterations (${maxIterations}). Task may be incomplete.`;
    }

    await db
      .update(executionsTable)
      .set({ status: "completed", result: finalResult, completedAt: new Date(), iterations: history.length })
      .where(eq(executionsTable.id, executionId));

    await db.update(agentsTable).set({ status: "completed" }).where(eq(agentsTable.id, agentId));
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    logger.error({ executionId, err }, "Agent execution failed");

    await db
      .update(executionsTable)
      .set({ status: "failed", result: errMsg, completedAt: new Date() })
      .where(eq(executionsTable.id, executionId));

    await db.update(agentsTable).set({ status: "failed" }).where(eq(agentsTable.id, agentId));
  } finally {
    activeExecutions.delete(executionId);
  }
}
