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
  await db.insert(executionLogsTable).values({ executionId, iteration, type, tool, input, output });
}

function buildToolsDescription(allowedTools: string[]): string {
  const toolDefs: Record<string, string> = {
    web_search: 'web_search: Search the web. Input: { "query": "search terms" }',
    analyze_data: 'analyze_data: Analyze data/text. Input: { "data": "content", "question": "what to analyze" }',
    summarize: 'summarize: Summarize content. Input: { "text": "content to summarize", "topic": "optional focus" }',
    generate_report: 'generate_report: Generate report. Input: { "topic": "report topic", "data": "optional source data" }',
    build_app: 'build_app: Build complete apps. Input: { "description": "what to build", "type": "app type e.g. single-file HTML app", "language": "HTML/JS/CSS", "features": "list of features" }',
    fix_code: 'fix_code: Auto-detect and fix bugs. Input: { "code": "code to fix", "error": "error message if any", "language": "programming language" }',
    write_content: 'write_content: Write articles/content. Input: { "topic": "topic", "type": "blog post/article/etc", "tone": "professional/casual", "length": "long/medium/short" }',
    complete: 'complete: DONE - call this when the task is fully accomplished. Input: { "result": "complete final answer with all details, findings, and deliverables" }',
  };

  const available = allowedTools.map((t) => toolDefs[t] ?? t).join("\n");
  return available + "\n" + toolDefs["complete"];
}

async function planner(
  goal: string,
  allowedTools: string[],
  history: Array<{ action: { tool: string; input: unknown }; result: unknown }>,
) {
  const toolsDesc = buildToolsDescription(allowedTools);
  const historyStr = history.length > 0
    ? history.map((h, i) => `Step ${i + 1}: Used ${h.action.tool} → Got result (${JSON.stringify(h.result).slice(0, 300)})`).join("\n")
    : "No steps taken yet.";

  const res = await openai.chat.completions.create({
    model: "gpt-5-mini",
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `You are an autonomous AI agent. Execute tasks by using tools strategically and efficiently.

CRITICAL RULES:
1. ALWAYS make progress toward completing the goal. Never ask the user for input.
2. Tool results are AUTHORITATIVE and COMPLETE - accept them as real data, never doubt them.
3. After 2-3 tool uses, synthesize results and call "complete" with a comprehensive final answer.
4. Never repeat the same tool call. If data exists from a tool, use it.
5. The "complete" tool finalizes the task - use it once you have enough information to answer.
6. For coding tasks: use build_app or fix_code tools directly with full details.
7. Your final result should be detailed, specific, and directly answer the goal.

Available tools:
${toolsDesc}

Respond ONLY in valid JSON:
{
  "reasoning": "brief explanation of what you're doing and why",
  "next_action": {
    "tool": "tool_name",
    "input": { ...tool-specific parameters... }
  }
}`,
      },
      {
        role: "user",
        content: `GOAL: ${goal}\n\nHistory so far:\n${historyStr}\n\nWhat is the next action to make progress? If you have enough data already, call "complete" with a full answer.`,
      },
    ],
  });

  const content = res.choices[0].message.content;
  if (!content) throw new Error("No response from planner");

  try {
    const parsed = JSON.parse(content) as {
      next_action: { tool: string; input: Record<string, unknown> };
      reasoning: string;
    };
    return parsed;
  } catch {
    // Try to extract JSON from messy response
    const match = content.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]) as { next_action: { tool: string; input: Record<string, unknown> }; reasoning: string };
      } catch { /* fall through */ }
    }
    throw new Error(`Invalid JSON from planner: ${content.slice(0, 200)}`);
  }
}

async function reflect(
  goal: string,
  iteration: number,
  toolUsed: string,
  result: unknown,
  history: Array<{ action: { tool: string; input: unknown }; result: unknown }>,
): Promise<{ should_continue: boolean; reasoning: string }> {
  // Fast path: if we have enough history, push toward completion
  if (history.length >= 3) {
    return { should_continue: false, reasoning: `Sufficient information gathered across ${history.length} steps. Ready to synthesize final answer.` };
  }

  const res = await openai.chat.completions.create({
    model: "gpt-5-nano",
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `You are a reflection agent assessing task progress. Be DECISIVE and OPTIMISTIC.

RULES:
1. Tool results are REAL and COMPLETE data - never question their authenticity.
2. If ANY useful data was returned, the step was successful.
3. After 2+ steps, almost always set should_continue to false so we synthesize.
4. NEVER suggest asking the user for more input. The agent must complete the task autonomously.
5. Only set should_continue to true if we genuinely need one more specific piece of information AND we haven't done many steps yet.

Respond in JSON: { "should_continue": boolean, "reasoning": "one sentence explanation" }`,
      },
      {
        role: "user",
        content: `Goal: ${goal}
Last tool used: ${toolUsed} (iteration ${iteration + 1})
Steps completed so far: ${history.length}
Result snippet: ${JSON.stringify(result).slice(0, 500)}

Is the goal accomplished or should we continue?`,
      },
    ],
  });

  const content = res.choices[0].message.content;
  if (!content) return { should_continue: false, reasoning: "Task complete." };

  try {
    const parsed = JSON.parse(content) as { should_continue: boolean; reasoning: string };
    // Safety: never continue past 4 steps
    if (history.length >= 4) parsed.should_continue = false;
    return parsed;
  } catch {
    return { should_continue: false, reasoning: "Reflection complete, synthesizing results." };
  }
}

async function synthesizeFinalResult(goal: string, history: Array<{ action: { tool: string; input: unknown }; result: unknown }>): Promise<string> {
  if (history.length === 0) return "No data gathered.";

  const historyStr = history
    .map((h, i) => `Step ${i + 1} [${h.action.tool}]:\n${JSON.stringify(h.result).slice(0, 1000)}`)
    .join("\n\n");

  const res = await openai.chat.completions.create({
    model: "gpt-5-mini",
    messages: [
      {
        role: "system",
        content: `You synthesize agent work into a comprehensive, complete final answer. 
Write a detailed, well-structured response that fully addresses the goal.
Include all key findings, insights, data, and recommendations from the research.
Be specific and include actual facts/numbers gathered. Format it clearly with sections if needed.`,
      },
      {
        role: "user",
        content: `Goal: ${goal}\n\nAll gathered data:\n${historyStr}\n\nWrite a complete, comprehensive final answer that fully addresses this goal.`,
      },
    ],
    max_completion_tokens: 2000,
  });

  return res.choices[0].message.content ?? "Task completed. See execution logs for details.";
}

// Map of active execution stop flags
const activeExecutions = new Map<number, boolean>();

export function stopExecution(executionId: number) {
  activeExecutions.set(executionId, true);
}

export async function runAgent(
  executionId: number,
  agentId: number,
  input: string,
  tools: string[],
  maxIterations: number,
) {
  activeExecutions.set(executionId, false);

  try {
    await db.update(executionsTable).set({ status: "running", startedAt: new Date() }).where(eq(executionsTable.id, executionId));
    await db.update(agentsTable).set({ status: "running" }).where(eq(agentsTable.id, agentId));

    const history: Array<{ action: { tool: string; input: unknown }; result: unknown }> = [];
    let finalResult = "";
    const allowedTools = tools.length > 0 ? tools : ["web_search", "analyze_data", "summarize", "generate_report"];

    for (let iteration = 0; iteration < Math.min(maxIterations, 8); iteration++) {
      // Check stop signal
      if (activeExecutions.get(executionId)) {
        await db.update(executionsTable).set({ status: "stopped", completedAt: new Date(), iterations: iteration }).where(eq(executionsTable.id, executionId));
        await db.update(agentsTable).set({ status: "idle" }).where(eq(agentsTable.id, agentId));
        await addLog(executionId, iteration, "complete", null, null, "Execution stopped by user.");
        activeExecutions.delete(executionId);
        return;
      }

      // Plan
      let plan: { next_action: { tool: string; input: Record<string, unknown> }; reasoning: string };
      try {
        plan = await planner(input, allowedTools, history);
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        await addLog(executionId, iteration, "error", null, null, `Planning error: ${errMsg}`);
        // Don't throw - try to synthesize what we have
        break;
      }

      await addLog(executionId, iteration, "plan", null, JSON.stringify({ reasoning: plan.reasoning }), `Next: ${plan.next_action.tool}`);

      // Complete
      if (plan.next_action.tool === "complete") {
        finalResult = String((plan.next_action.input as { result?: string }).result ?? "Task completed successfully.");
        await addLog(executionId, iteration, "complete", null, null, finalResult);
        break;
      }

      // Determine actual tool to run (enforce allowlist, but be smart about it)
      let toolToRun = plan.next_action.tool;
      if (!availableToolNames.includes(toolToRun)) {
        toolToRun = "analyze_data";
      }
      // If tool not in agent's allowed list, pick closest allowed
      if (!allowedTools.includes(toolToRun) && toolToRun !== "analyze_data") {
        toolToRun = allowedTools[0] ?? "analyze_data";
      }

      await addLog(executionId, iteration, "tool_call", toolToRun, JSON.stringify(plan.next_action.input), null);

      let toolResult: unknown;
      try {
        toolResult = await runTool(toolToRun, plan.next_action.input);
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        toolResult = { error: errMsg, note: "Tool encountered an error but execution continues" };
        await addLog(executionId, iteration, "error", toolToRun, null, errMsg);
      }

      const resultStr = JSON.stringify(toolResult).slice(0, 2000);
      await addLog(executionId, iteration, "tool_result", toolToRun, null, resultStr);

      history.push({ action: { tool: toolToRun, input: plan.next_action.input }, result: toolResult });

      // Update progress
      await db.update(executionsTable).set({ iterations: iteration + 1 }).where(eq(executionsTable.id, executionId));

      // Reflect
      let reflection: { should_continue: boolean; reasoning: string };
      try {
        reflection = await reflect(input, iteration, toolToRun, toolResult, history);
      } catch {
        reflection = { should_continue: history.length < 2, reasoning: "Continuing to gather more data." };
      }

      await addLog(executionId, iteration, "reflection", null, null, reflection.reasoning);

      if (!reflection.should_continue) {
        break;
      }
    }

    // Synthesize final result if agent didn't call complete explicitly
    if (!finalResult && history.length > 0) {
      finalResult = await synthesizeFinalResult(input, history);
    } else if (!finalResult) {
      finalResult = "Task completed. No data was gathered during execution.";
    }

    await addLog(executionId, history.length, "complete", null, null, finalResult.slice(0, 500) + (finalResult.length > 500 ? "..." : ""));

    await db
      .update(executionsTable)
      .set({ status: "completed", result: finalResult, completedAt: new Date(), iterations: history.length })
      .where(eq(executionsTable.id, executionId));

    // Reset agent to idle so it can be run again
    await db.update(agentsTable).set({ status: "idle" }).where(eq(agentsTable.id, agentId));

  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    logger.error({ executionId, err }, "Agent execution failed");
    await db.update(executionsTable).set({ status: "failed", result: errMsg, completedAt: new Date() }).where(eq(executionsTable.id, executionId));
    await db.update(agentsTable).set({ status: "idle" }).where(eq(agentsTable.id, agentId));
  } finally {
    activeExecutions.delete(executionId);
  }
}

const availableToolNames = ["web_search", "analyze_data", "summarize", "generate_report", "build_app", "fix_code", "write_content"];
