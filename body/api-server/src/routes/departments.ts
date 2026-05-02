import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { departmentsTable } from "@workspace/db";

const router: IRouter = Router();

router.get("/departments", async (req, res) => {
  try {
    const departments = await db.select().from(departmentsTable);
    res.json(departments);
  } catch (err) {
    req.log.error({ err }, "Failed to list departments");
    res.status(500).json({ error: "Failed to list departments" });
  }
});

export default router;
