import { Router, type IRouter } from "express";
import healthRouter from "./health";
import ticketsRouter from "./tickets";
import departmentsRouter from "./departments";
import dashboardRouter from "./dashboard";
import triageRouter from "./triage";
import chatRouter from "./chat";
import authRouter from "./auth";
import liveChatRouter from "./live-chat";

const router: IRouter = Router();

router.use(authRouter);
router.use(healthRouter);
router.use(ticketsRouter);
router.use(departmentsRouter);
router.use(dashboardRouter);
router.use(triageRouter);
router.use(chatRouter);
router.use(liveChatRouter);

export default router;
