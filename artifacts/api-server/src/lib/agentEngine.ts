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

const TOOL_DESCRIPTIONS: Record<string, string> = {
  web_search: 'web_search({ "query": "search terms" }) — Search web for info, news, data',
  analyze_data: 'analyze_data({ "data": "...", "question": "..." }) — Analyze text/data for insights',
  summarize: 'summarize({ "text": "...", "topic": "..." }) — Summarize content into key points',
  generate_report: 'generate_report({ "topic": "...", "data": "..." }) — Write a structured report',
  build_app: 'build_app({ "description": "...", "type": "single-file HTML app", "features": "..." }) — Build a COMPLETE working app with full code',
  fix_code: 'fix_code({ "code": "...", "error": "...", "language": "..." }) — Auto-detect and fix ALL bugs in code',
  write_content: 'write_content({ "topic": "...", "type": "blog post", "tone": "professional", "length": "long" }) — Write complete articles/content',
  complete: 'complete({ "result": "final comprehensive answer with all data, code, and findings" }) — FINISH the task with a complete result',
};

function detectTaskType(goal: string, tools: string[]): "coding" | "fixing" | "research" | "content" | "general" {
  const lowerGoal = goal.toLowerCase();
  if (tools.includes("build_app") && (lowerGoal.includes("build") || lowerGoal.includes("create") || lowerGoal.includes("make") || lowerGoal.includes("app") || lowerGoal.includes("html") || lowerGoal.includes("website") || lowerGoal.includes("develop"))) {
    return "coding";
  }
  if (tools.includes("fix_code") && (lowerGoal.includes("fix") || lowerGoal.includes("bug") || lowerGoal.includes("error") || lowerGoal.includes("debug") || lowerGoal.includes("broken") || lowerGoal.includes("issue"))) {
    return "fixing";
  }
  if (tools.includes("write_content") && (lowerGoal.includes("write") || lowerGoal.includes("article") || lowerGoal.includes("blog") || lowerGoal.includes("content") || lowerGoal.includes("post"))) {
    return "content";
  }
  if (tools.includes("web_search") && (lowerGoal.includes("research") || lowerGoal.includes("search") || lowerGoal.includes("find") || lowerGoal.includes("analyze") || lowerGoal.includes("news") || lowerGoal.includes("trend"))) {
    return "research";
  }
  return "general";
}

function buildPlannerPrompt(taskType: string, allowedTools: string[]): string {
  const toolList = allowedTools.map((t) => TOOL_DESCRIPTIONS[t] ?? t).join("\n");

  if (taskType === "coding") {
    return `You are an AI agent specialized in building apps. Use build_app to create complete working code.

STRATEGY: Call build_app immediately with full details. After getting the code, call complete.
Maximum 2 steps: (1) build_app → (2) complete

Available tools:
${toolList}
${TOOL_DESCRIPTIONS["complete"]}

Respond in valid JSON ONLY:
{ "reasoning": "brief explanation", "next_action": { "tool": "tool_name", "input": { ...params } } }`;
  }

  if (taskType === "fixing") {
    return `You are an AI agent specialized in fixing code bugs. Use fix_code to detect and fix all issues.

STRATEGY: Call fix_code immediately with the code. After getting fixes, call complete.
Maximum 2 steps: (1) fix_code → (2) complete

Available tools:
${toolList}
${TOOL_DESCRIPTIONS["complete"]}

Respond in valid JSON ONLY:
{ "reasoning": "brief explanation", "next_action": { "tool": "tool_name", "input": { ...params } } }`;
  }

  if (taskType === "content") {
    return `You are a content creation AI agent. Write high-quality content on any topic.

STRATEGY: Optionally do a quick web_search first for facts, then write_content, then complete.
Maximum 3 steps total.

Available tools:
${toolList}
${TOOL_DESCRIPTIONS["complete"]}

Respond in valid JSON ONLY:
{ "reasoning": "brief explanation", "next_action": { "tool": "tool_name", "input": { ...params } } }`;
  }

  return `You are an autonomous AI research agent. Use tools strategically to accomplish goals.

RULES:
1. Choose tools wisely — pick the most relevant tool for the next step
2. After 2-3 steps, synthesize results and call complete
3. NEVER repeat a tool call with the same input
4. Tool results are authoritative — treat them as real data
5. Always make progress toward the goal

Available tools:
${toolList}
${TOOL_DESCRIPTIONS["complete"]}

Respond in valid JSON ONLY:
{ "reasoning": "brief explanation", "next_action": { "tool": "tool_name", "input": { ...params } } }`;
}

async function planner(
  goal: string,
  taskType: string,
  allowedTools: string[],
  history: Array<{ action: { tool: string; input: unknown }; result: unknown }>,
): Promise<{ next_action: { tool: string; input: Record<string, unknown> }; reasoning: string }> {
  const systemPrompt = buildPlannerPrompt(taskType, allowedTools);

  const historyStr =
    history.length === 0
      ? "No steps taken yet — this is the first action."
      : history.map((h, i) => `Step ${i + 1}: ${h.action.tool}(${JSON.stringify(h.action.input).slice(0, 100)}) → result available`).join("\n");

  const res = await openai.chat.completions.create({
    model: "gpt-5-mini",
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: `GOAL: ${goal}\n\nProgress so far:\n${historyStr}\n\nWhat is the next action? If you have sufficient results already, call "complete" with the full answer.`,
      },
    ],
  });

  const content = res.choices[0].message.content ?? "{}";
  try {
    return JSON.parse(content) as { next_action: { tool: string; input: Record<string, unknown> }; reasoning: string };
  } catch {
    const match = content.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]) as { next_action: { tool: string; input: Record<string, unknown> }; reasoning: string };
      } catch { /* fall through */ }
    }
    throw new Error(`Planner returned invalid JSON: ${content.slice(0, 200)}`);
  }
}

function shouldStop(
  taskType: string,
  history: Array<{ action: { tool: string; input: unknown }; result: unknown }>,
  lastTool: string,
): { stop: boolean; reason: string } {
  // Coding and fixing: stop after 1 tool use (we have the code)
  if ((taskType === "coding" || taskType === "fixing") && history.length >= 1) {
    return { stop: true, reason: "Code generated successfully. Synthesizing final result." };
  }
  // Content: stop after 1-2 steps
  if (taskType === "content" && history.length >= 2) {
    return { stop: true, reason: "Content ready. Synthesizing final result." };
  }
  // Research: stop after 3 steps
  if (history.length >= 3) {
    return { stop: true, reason: `Completed ${history.length} research steps. Synthesizing comprehensive result.` };
  }
  return { stop: false, reason: "" };
}

async function synthesizeFinalResult(
  goal: string,
  taskType: string,
  history: Array<{ action: { tool: string; input: unknown }; result: unknown }>,
): Promise<string> {
  if (history.length === 0) return "No data gathered.";

  // For coding tasks: extract and present the code directly
  if (taskType === "coding" || taskType === "fixing") {
    const lastResult = history[history.length - 1].result as Record<string, unknown>;
    const appName = lastResult.appName ?? lastResult.language ?? "App";
    const description = lastResult.description ?? goal;

    if (taskType === "coding" && lastResult.files) {
      const files = lastResult.files as Array<{ filename: string; language: string; content: string }>;
      const primaryFile = files[0];
      const sections = [
        `# ${appName}`,
        `**${description}**`,
        ``,
        `## Files Generated (${files.length})`,
        files.map((f) => `- \`${f.filename}\` (${f.language})`).join("\n"),
        ``,
        `## Instructions`,
        String(lastResult.instructions ?? "Open index.html in your browser"),
        ``,
        `## Features`,
        Array.isArray(lastResult.features) ? lastResult.features.map((f: unknown) => `- ${f}`).join("\n") : String(lastResult.features ?? ""),
        ``,
        `## Tech Stack`,
        Array.isArray(lastResult.techStack) ? lastResult.techStack.join(", ") : String(lastResult.techStack ?? ""),
        ``,
        `## Code`,
        `\`\`\`${primaryFile?.language ?? "html"}`,
        primaryFile?.content ?? "",
        `\`\`\``,
      ];
      return sections.filter(Boolean).join("\n");
    }

    if (taskType === "fixing") {
      const issues = Array.isArray(lastResult.originalIssues) ? lastResult.originalIssues : [];
      const tips = Array.isArray(lastResult.preventionTips) ? lastResult.preventionTips : [];
      const sections = [
        `# Code Fix Complete`,
        `**Language:** ${lastResult.language ?? "Unknown"}`,
        `**Issues Found & Fixed:** ${lastResult.issuesFound ?? issues.length}`,
        ``,
        `## Bugs Fixed`,
        issues.map((i: unknown) => `- ${i}`).join("\n") || "- All detected issues resolved",
        ``,
        `## Explanation`,
        String(lastResult.explanation ?? ""),
        ``,
        `## Fixed Code`,
        `\`\`\`${lastResult.language ?? ""}`,
        String(lastResult.fixedCode ?? ""),
        `\`\`\``,
        ``,
        `## Prevention Tips`,
        tips.map((t: unknown) => `- ${t}`).join("\n"),
      ];
      return sections.filter(Boolean).join("\n");
    }
  }

  // For research/content: use AI to synthesize
  const historyStr = history
    .map((h, i) => `Step ${i + 1} [${h.action.tool}]:\n${JSON.stringify(h.result).slice(0, 1500)}`)
    .join("\n\n---\n\n");

  const res = await openai.chat.completions.create({
    model: "gpt-5-mini",
    messages: [
      {
        role: "system",
        content: `Synthesize research results into a comprehensive, well-structured final answer.
Include all key findings, data, insights, and recommendations. Be specific with facts and numbers.
Format with clear sections and headings. Make it detailed and actionable.`,
      },
      {
        role: "user",
        content: `Goal: ${goal}\n\nAll gathered data:\n${historyStr}\n\nWrite a complete, comprehensive final answer.`,
      },
    ],
    max_completion_tokens: 2000,
  });

  return res.choices[0].message.content ?? "Task completed. See execution logs for details.";
}

// Active execution stop flags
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

    const allowedTools = tools.length > 0 ? tools : ["web_search", "analyze_data", "summarize", "generate_report"];
    const taskType = detectTaskType(input, allowedTools);
    const history: Array<{ action: { tool: string; input: unknown }; result: unknown }> = [];
    let finalResult = "";
    const cap = Math.min(maxIterations, 8);

    await addLog(executionId, 0, "plan", null, null, `Task type detected: ${taskType}. Starting execution with tools: ${allowedTools.join(", ")}`);

    for (let iteration = 0; iteration < cap; iteration++) {
      // Check stop signal
      if (activeExecutions.get(executionId)) {
        await db.update(executionsTable).set({ status: "stopped", completedAt: new Date(), iterations: iteration }).where(eq(executionsTable.id, executionId));
        await db.update(agentsTable).set({ status: "idle" }).where(eq(agentsTable.id, agentId));
        await addLog(executionId, iteration, "complete", null, null, "Execution stopped by user.");
        activeExecutions.delete(executionId);
        return;
      }

      // Plan next step
      let plan: { next_action: { tool: string; input: Record<string, unknown> }; reasoning: string };
      try {
        plan = await planner(input, taskType, allowedTools, history);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        await addLog(executionId, iteration, "error", null, null, `Planning error: ${msg}`);
        break;
      }

      await addLog(executionId, iteration, "plan", null, JSON.stringify({ reasoning: plan.reasoning }), `Next: ${plan.next_action.tool}`);

      // Handle complete
      if (plan.next_action.tool === "complete") {
        finalResult = String((plan.next_action.input as { result?: string }).result ?? "Task completed.");
        await addLog(executionId, iteration, "complete", null, null, finalResult.slice(0, 500));
        break;
      }

      // Resolve tool name
      let toolToRun = plan.next_action.tool;
      const validTools = ["web_search", "analyze_data", "summarize", "generate_report", "build_app", "fix_code", "write_content"];
      if (!validTools.includes(toolToRun)) toolToRun = allowedTools[0] ?? "analyze_data";
      if (!allowedTools.includes(toolToRun)) toolToRun = allowedTools[0] ?? "analyze_data";

      await addLog(executionId, iteration, "tool_call", toolToRun, JSON.stringify(plan.next_action.input).slice(0, 500), null);

      // Run tool
      let toolResult: unknown;
      try {
        toolResult = await runTool(toolToRun, plan.next_action.input);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        toolResult = { error: msg };
        await addLog(executionId, iteration, "error", toolToRun, null, msg);
      }

      const resultStr = JSON.stringify(toolResult).slice(0, 2000);
      await addLog(executionId, iteration, "tool_result", toolToRun, null, resultStr);

      history.push({ action: { tool: toolToRun, input: plan.next_action.input }, result: toolResult });

      await db.update(executionsTable).set({ iterations: iteration + 1 }).where(eq(executionsTable.id, executionId));

      // Decide whether to continue
      const { stop, reason } = shouldStop(taskType, history, toolToRun);
      await addLog(executionId, iteration, "reflection", null, null, stop ? reason : `Continuing — completed ${history.length} step(s).`);

      if (stop) break;
    }

    // Synthesize final result
    if (!finalResult) {
      finalResult = await synthesizeFinalResult(input, taskType, history);
    }

    const preview = finalResult.slice(0, 500) + (finalResult.length > 500 ? "…" : "");
    await addLog(executionId, history.length, "complete", null, null, preview);

    await db
      .update(executionsTable)
      .set({ status: "completed", result: finalResult, completedAt: new Date(), iterations: history.length })
      .where(eq(executionsTable.id, executionId));

    await db.update(agentsTable).set({ status: "idle" }).where(eq(agentsTable.id, agentId));
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ executionId, err }, "Agent execution failed");
    await db.update(executionsTable).set({ status: "failed", result: msg, completedAt: new Date() }).where(eq(executionsTable.id, executionId));
    await db.update(agentsTable).set({ status: "idle" }).where(eq(agentsTable.id, agentId));
  } finally {
    activeExecutions.delete(executionId);
  }
}
