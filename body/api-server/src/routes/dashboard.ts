import { Router, type IRouter } from "express";
import { db, ticketsTable, departmentsTable } from "@workspace/db";
import { sql, eq, and, gte } from "drizzle-orm";

const router: IRouter = Router();

router.get("/dashboard/summary", async (req, res) => {
  try {
    const allTickets = await db.select().from(ticketsTable);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const totalTickets = allTickets.length;
    const openTickets = allTickets.filter((t) => t.status === "open").length;
    const inProgressTickets = allTickets.filter(
      (t) => t.status === "in_progress",
    ).length;
    const escalatedTickets = allTickets.filter(
      (t) => t.status === "escalated",
    ).length;
    const resolvedTickets = allTickets.filter(
      (t) => t.status === "resolved",
    ).length;
    const closedTickets = allTickets.filter(
      (t) => t.status === "closed",
    ).length;
    const criticalTickets = allTickets.filter(
      (t) => t.urgencyScore === 5,
    ).length;
    const todayTickets = allTickets.filter(
      (t) => new Date(t.createdAt) >= today,
    ).length;

    const avgUrgencyScore =
      totalTickets > 0
        ? allTickets.reduce((sum, t) => sum + t.urgencyScore, 0) / totalTickets
        : 0;

    const recentTickets = await db
      .select()
      .from(ticketsTable)
      .orderBy(sql`${ticketsTable.createdAt} DESC`)
      .limit(10);

    res.json({
      totalTickets,
      openTickets,
      inProgressTickets,
      escalatedTickets,
      resolvedTickets,
      closedTickets,
      avgUrgencyScore: Math.round(avgUrgencyScore * 10) / 10,
      criticalTickets,
      todayTickets,
      recentTickets,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get dashboard summary");
    res.status(500).json({ error: "Failed to get dashboard summary" });
  }
});

router.get("/dashboard/department-breakdown", async (req, res) => {
  try {
    const departments = await db.select().from(departmentsTable);
    const tickets = await db.select().from(ticketsTable);

    const breakdown = departments.map((dept) => {
      const deptTickets = tickets.filter(
        (t) => t.departmentCode === dept.code,
      );
      const openTickets = deptTickets.filter((t) =>
        ["open", "in_progress", "escalated"].includes(t.status),
      ).length;
      const resolvedTickets = deptTickets.filter((t) =>
        ["resolved", "closed"].includes(t.status),
      ).length;
      const avgUrgencyScore =
        deptTickets.length > 0
          ? deptTickets.reduce((sum, t) => sum + t.urgencyScore, 0) /
            deptTickets.length
          : 0;

      return {
        departmentCode: dept.code,
        departmentName: dept.name,
        category: dept.category,
        totalTickets: deptTickets.length,
        openTickets,
        resolvedTickets,
        avgUrgencyScore: Math.round(avgUrgencyScore * 10) / 10,
      };
    });

    res.json(breakdown.filter((b) => b.totalTickets > 0));
  } catch (err) {
    req.log.error({ err }, "Failed to get department breakdown");
    res.status(500).json({ error: "Failed to get department breakdown" });
  }
});

router.get("/dashboard/recent-activity", async (req, res) => {
  try {
    const limit = parseInt((req.query.limit as string) ?? "20") || 20;
    const tickets = await db
      .select()
      .from(ticketsTable)
      .orderBy(sql`${ticketsTable.createdAt} DESC`)
      .limit(Math.min(limit, 50));

    res.json(tickets);
  } catch (err) {
    req.log.error({ err }, "Failed to get recent activity");
    res.status(500).json({ error: "Failed to get recent activity" });
  }
});

export default router;
