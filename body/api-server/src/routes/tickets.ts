import { Router, type IRouter } from "express";
import { db, ticketsTable, departmentsTable } from "@workspace/db";
import {
  CreateTicketBody,
  UpdateTicketBody,
  AddTicketTagBody,
  ListTicketsQueryParams,
} from "@workspace/api-zod";
import { eq, and, ilike, or, sql } from "drizzle-orm";

const router: IRouter = Router();

router.get("/tickets", async (req, res) => {
  try {
    const parsed = ListTicketsQueryParams.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid query params" });
      return;
    }
    const { status, departmentCode, urgency, search } = parsed.data;

    const conditions = [];
    if (status) conditions.push(eq(ticketsTable.status, status as any));
    if (departmentCode)
      conditions.push(eq(ticketsTable.departmentCode, departmentCode));
    if (urgency) conditions.push(eq(ticketsTable.urgencyScore, urgency));
    if (search) {
      conditions.push(
        or(
          ilike(ticketsTable.citizenQuery, `%${search}%`),
          ilike(ticketsTable.aiSummary, `%${search}%`),
        ),
      );
    }

    const tickets =
      conditions.length > 0
        ? await db
            .select()
            .from(ticketsTable)
            .where(and(...conditions))
            .orderBy(sql`${ticketsTable.createdAt} DESC`)
        : await db
            .select()
            .from(ticketsTable)
            .orderBy(sql`${ticketsTable.createdAt} DESC`);

    res.json(tickets);
  } catch (err) {
    req.log.error({ err }, "Failed to list tickets");
    res.status(500).json({ error: "Failed to list tickets" });
  }
});

router.post("/tickets", async (req, res) => {
  try {
    const parsed = CreateTicketBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request body" });
      return;
    }

    const dept = await db
      .select()
      .from(departmentsTable)
      .where(eq(departmentsTable.code, parsed.data.departmentCode))
      .limit(1);

    const departmentName =
      dept[0]?.name ?? parsed.data.departmentCode;

    const [ticket] = await db
      .insert(ticketsTable)
      .values({
        citizenQuery: parsed.data.citizenQuery,
        aiSummary: parsed.data.aiSummary,
        intent: parsed.data.intent as any,
        departmentCode: parsed.data.departmentCode,
        departmentName,
        urgencyScore: parsed.data.urgencyScore,
        tags: parsed.data.tags ?? [],
        inputMethod: parsed.data.inputMethod as any,
      })
      .returning();

    res.status(201).json(ticket);
  } catch (err) {
    req.log.error({ err }, "Failed to create ticket");
    res.status(500).json({ error: "Failed to create ticket" });
  }
});

router.get("/tickets/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid ticket ID" });
      return;
    }

    const [ticket] = await db
      .select()
      .from(ticketsTable)
      .where(eq(ticketsTable.id, id));

    if (!ticket) {
      res.status(404).json({ error: "Ticket not found" });
      return;
    }

    res.json(ticket);
  } catch (err) {
    req.log.error({ err }, "Failed to get ticket");
    res.status(500).json({ error: "Failed to get ticket" });
  }
});

router.patch("/tickets/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid ticket ID" });
      return;
    }

    const parsed = UpdateTicketBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request body" });
      return;
    }

    const updates: Record<string, unknown> = {
      updatedAt: new Date(),
    };
    if (parsed.data.status !== undefined)
      updates.status = parsed.data.status;
    if (parsed.data.operatorNotes !== undefined)
      updates.operatorNotes = parsed.data.operatorNotes;
    if (parsed.data.urgencyScore !== undefined)
      updates.urgencyScore = parsed.data.urgencyScore;

    const [ticket] = await db
      .update(ticketsTable)
      .set(updates)
      .where(eq(ticketsTable.id, id))
      .returning();

    if (!ticket) {
      res.status(404).json({ error: "Ticket not found" });
      return;
    }

    res.json(ticket);
  } catch (err) {
    req.log.error({ err }, "Failed to update ticket");
    res.status(500).json({ error: "Failed to update ticket" });
  }
});

router.post("/tickets/:id/tags", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid ticket ID" });
      return;
    }

    const parsed = AddTicketTagBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request body" });
      return;
    }

    const [existing] = await db
      .select()
      .from(ticketsTable)
      .where(eq(ticketsTable.id, id));

    if (!existing) {
      res.status(404).json({ error: "Ticket not found" });
      return;
    }

    const currentTags = existing.tags ?? [];
    if (!currentTags.includes(parsed.data.tag)) {
      const [ticket] = await db
        .update(ticketsTable)
        .set({
          tags: [...currentTags, parsed.data.tag],
          updatedAt: new Date(),
        })
        .where(eq(ticketsTable.id, id))
        .returning();

      res.json(ticket);
    } else {
      res.json(existing);
    }
  } catch (err) {
    req.log.error({ err }, "Failed to add tag");
    res.status(500).json({ error: "Failed to add tag" });
  }
});

export default router;
