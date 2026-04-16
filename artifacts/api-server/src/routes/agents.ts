import { Router, type IRouter } from "express";
import { eq, desc, count, avg, sql } from "drizzle-orm";
import { db, agentsTable, executionsTable } from "@workspace/db";
import {
  ListAgentsResponse,
  CreateAgentBody,
  GetAgentParams,
  GetAgentResponse,
  UpdateAgentParams,
  UpdateAgentBody,
  UpdateAgentResponse,
  DeleteAgentParams,
  RunAgentParams,
  RunAgentBody,
  ListAgentExecutionsParams,
  ListAgentExecutionsResponse,
  GetDashboardStatsResponse,
  GetRecentActivityResponse,
} from "@workspace/api-zod";
import { runAgent } from "../lib/agentEngine";
import { serializeDates } from "../lib/serialize";

const router: IRouter = Router();

// GET /agents - list all agents
router.get("/agents", async (_req, res): Promise<void> => {
  const agents = await db.select().from(agentsTable).orderBy(desc(agentsTable.createdAt));
  res.json(ListAgentsResponse.parse(serializeDates(agents)));
});

// POST /agents - create agent
router.post("/agents", async (req, res): Promise<void> => {
  const parsed = CreateAgentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [agent] = await db
    .insert(agentsTable)
    .values({
      name: parsed.data.name,
      goal: parsed.data.goal,
      tools: parsed.data.tools,
      maxIterations: parsed.data.maxIterations,
      maxBudget: parsed.data.maxBudget,
      status: "idle",
    })
    .returning();

  res.status(201).json(GetAgentResponse.parse(serializeDates(agent)));
});

// GET /agents/:id - get agent
router.get("/agents/:id", async (req, res): Promise<void> => {
  const params = GetAgentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [agent] = await db.select().from(agentsTable).where(eq(agentsTable.id, params.data.id));
  if (!agent) {
    res.status(404).json({ error: "Agent not found" });
    return;
  }

  res.json(GetAgentResponse.parse(serializeDates(agent)));
});

// PATCH /agents/:id - update agent
router.patch("/agents/:id", async (req, res): Promise<void> => {
  const params = UpdateAgentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateAgentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const updateData: Record<string, unknown> = { updatedAt: new Date() };
  if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
  if (parsed.data.goal !== undefined) updateData.goal = parsed.data.goal;
  if (parsed.data.tools !== undefined) updateData.tools = parsed.data.tools;
  if (parsed.data.maxIterations !== undefined) updateData.maxIterations = parsed.data.maxIterations;
  if (parsed.data.maxBudget !== undefined) updateData.maxBudget = parsed.data.maxBudget;
  if (parsed.data.status !== undefined) updateData.status = parsed.data.status;

  const [agent] = await db
    .update(agentsTable)
    .set(updateData)
    .where(eq(agentsTable.id, params.data.id))
    .returning();

  if (!agent) {
    res.status(404).json({ error: "Agent not found" });
    return;
  }

  res.json(UpdateAgentResponse.parse(serializeDates(agent)));
});

// DELETE /agents/:id - delete agent
router.delete("/agents/:id", async (req, res): Promise<void> => {
  const params = DeleteAgentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [agent] = await db.delete(agentsTable).where(eq(agentsTable.id, params.data.id)).returning();
  if (!agent) {
    res.status(404).json({ error: "Agent not found" });
    return;
  }

  res.sendStatus(204);
});

// POST /agents/:id/run - start execution
router.post("/agents/:id/run", async (req, res): Promise<void> => {
  const params = RunAgentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = RunAgentBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [agent] = await db.select().from(agentsTable).where(eq(agentsTable.id, params.data.id));
  if (!agent) {
    res.status(404).json({ error: "Agent not found" });
    return;
  }

  const [execution] = await db
    .insert(executionsTable)
    .values({
      agentId: agent.id,
      input: body.data.input,
      status: "queued",
      iterations: 0,
    })
    .returning();

  // Run in background (don't await)
  runAgent(execution.id, agent.id, body.data.input, agent.tools, agent.maxIterations).catch((err) => {
    req.log.error({ err, executionId: execution.id }, "Background agent failed");
  });

  res.status(201).json(serializeDates({
    id: execution.id,
    agentId: execution.agentId,
    input: execution.input,
    status: execution.status,
    result: execution.result,
    iterations: execution.iterations,
    startedAt: execution.startedAt,
    completedAt: execution.completedAt,
    createdAt: execution.createdAt,
  }));
});

// GET /agents/:id/executions - list executions for agent
router.get("/agents/:id/executions", async (req, res): Promise<void> => {
  const params = ListAgentExecutionsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const executions = await db
    .select()
    .from(executionsTable)
    .where(eq(executionsTable.agentId, params.data.id))
    .orderBy(desc(executionsTable.createdAt));

  res.json(ListAgentExecutionsResponse.parse(serializeDates(executions)));
});

// GET /dashboard/stats
router.get("/dashboard/stats", async (_req, res): Promise<void> => {
  const [agentStats] = await db
    .select({
      totalAgents: count(),
      runningAgents: sql<number>`COUNT(CASE WHEN status = 'running' THEN 1 END)`,
    })
    .from(agentsTable);

  const [execStats] = await db
    .select({
      totalExecutions: count(),
      successfulExecutions: sql<number>`COUNT(CASE WHEN status = 'completed' THEN 1 END)`,
      failedExecutions: sql<number>`COUNT(CASE WHEN status = 'failed' THEN 1 END)`,
      averageIterations: avg(executionsTable.iterations),
    })
    .from(executionsTable);

  res.json(
    GetDashboardStatsResponse.parse({
      totalAgents: Number(agentStats?.totalAgents ?? 0),
      runningAgents: Number(agentStats?.runningAgents ?? 0),
      totalExecutions: Number(execStats?.totalExecutions ?? 0),
      successfulExecutions: Number(execStats?.successfulExecutions ?? 0),
      failedExecutions: Number(execStats?.failedExecutions ?? 0),
      averageIterations: Number(execStats?.averageIterations ?? 0),
    }),
  );
});

// GET /dashboard/recent-activity
router.get("/dashboard/recent-activity", async (_req, res): Promise<void> => {
  const activity = await db
    .select({
      executionId: executionsTable.id,
      agentId: agentsTable.id,
      agentName: agentsTable.name,
      status: executionsTable.status,
      input: executionsTable.input,
      createdAt: executionsTable.createdAt,
    })
    .from(executionsTable)
    .innerJoin(agentsTable, eq(executionsTable.agentId, agentsTable.id))
    .orderBy(desc(executionsTable.createdAt))
    .limit(20);

  res.json(GetRecentActivityResponse.parse(serializeDates(activity)));
});

export default router;
