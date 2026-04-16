import { Router, type IRouter } from "express";
import healthRouter from "./health";
import agentsRouter from "./agents";
import executionsRouter from "./executions";
import toolsRouter from "./tools";

const router: IRouter = Router();

router.use(healthRouter);
router.use(agentsRouter);
router.use(executionsRouter);
router.use(toolsRouter);

export default router;
