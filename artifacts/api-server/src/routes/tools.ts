import { Router, type IRouter } from "express";
import { ListToolsResponse } from "@workspace/api-zod";
import { availableTools } from "../lib/tools";

const router: IRouter = Router();

// GET /tools
router.get("/tools", async (_req, res): Promise<void> => {
  res.json(ListToolsResponse.parse(availableTools));
});

export default router;
