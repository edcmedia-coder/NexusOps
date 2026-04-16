import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, executionsTable, executionLogsTable } from "@workspace/db";
import {
  GetExecutionParams,
  GetExecutionResponse,
  ListExecutionLogsParams,
  ListExecutionLogsResponse,
  StopExecutionParams,
  StopExecutionResponse,
} from "@workspace/api-zod";
import { stopExecution } from "../lib/agentEngine";
import { serializeDates } from "../lib/serialize";

const router: IRouter = Router();

// GET /executions/:id
router.get("/executions/:id", async (req, res): Promise<void> => {
  const params = GetExecutionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [execution] = await db.select().from(executionsTable).where(eq(executionsTable.id, params.data.id));
  if (!execution) {
    res.status(404).json({ error: "Execution not found" });
    return;
  }

  res.json(GetExecutionResponse.parse(serializeDates(execution)));
});

// GET /executions/:id/logs
router.get("/executions/:id/logs", async (req, res): Promise<void> => {
  const params = ListExecutionLogsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const logs = await db
    .select()
    .from(executionLogsTable)
    .where(eq(executionLogsTable.executionId, params.data.id))
    .orderBy(executionLogsTable.id);

  res.json(ListExecutionLogsResponse.parse(serializeDates(logs)));
});

// POST /executions/:id/stop
router.post("/executions/:id/stop", async (req, res): Promise<void> => {
  const params = StopExecutionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [execution] = await db.select().from(executionsTable).where(eq(executionsTable.id, params.data.id));
  if (!execution) {
    res.status(404).json({ error: "Execution not found" });
    return;
  }

  if (execution.status === "running" || execution.status === "queued") {
    stopExecution(execution.id);

    await db
      .update(executionsTable)
      .set({ status: "stopped", completedAt: new Date() })
      .where(eq(executionsTable.id, execution.id));

    const [updated] = await db.select().from(executionsTable).where(eq(executionsTable.id, execution.id));
    res.json(StopExecutionResponse.parse(serializeDates(updated)));
    return;
  }

  res.json(StopExecutionResponse.parse(serializeDates(execution)));
});

export default router;
