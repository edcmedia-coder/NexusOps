import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { executionsTable } from "./executions";

export const executionLogTypeEnum = ["plan", "tool_call", "tool_result", "reflection", "error", "complete"] as const;

export const executionLogsTable = pgTable("execution_logs", {
  id: serial("id").primaryKey(),
  executionId: integer("execution_id").notNull().references(() => executionsTable.id, { onDelete: "cascade" }),
  iteration: integer("iteration").notNull().default(0),
  type: text("type").notNull(),
  tool: text("tool"),
  input: text("input"),
  output: text("output"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertExecutionLogSchema = createInsertSchema(executionLogsTable).omit({ id: true, createdAt: true });
export type InsertExecutionLog = z.infer<typeof insertExecutionLogSchema>;
export type ExecutionLog = typeof executionLogsTable.$inferSelect;
