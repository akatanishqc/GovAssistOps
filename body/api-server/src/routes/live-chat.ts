import { Router, type IRouter } from "express";
import { db, liveChatsTable, liveChatMessagesTable, ticketsTable, citizensTable, operatorsTable } from "@workspace/db";
import { eq, and, inArray } from "drizzle-orm";
import { requireCitizenAuth, requireOperatorAuth, getSessionUser } from "../middleware/auth";

const router: IRouter = Router();

const ACTIVE_STATUSES = ["pending", "active", "citizen_afk"] as const;
const AFK_THRESHOLD_MS = 30_000;       // 30 s no heartbeat → AFK
const RETURNED_THRESHOLD_MS = 2 * 60 * 1000; // heartbeat within 2 min = "just returned"

// ── Operator: enable live chat for a ticket ──────────────────────────────────
router.post("/live-chat/enable/:ticketId", requireOperatorAuth, async (req, res) => {
  try {
    const operator = (req as any).operator;
    const ticketId = Number(req.params.ticketId);

    const [ticket] = await db.select().from(ticketsTable).where(eq(ticketsTable.id, ticketId)).limit(1);
    if (!ticket) { res.status(404).json({ error: "Ticket not found" }); return; }
    if (!ticket.citizenId) { res.status(400).json({ error: "Ticket has no linked citizen" }); return; }

    // Block if citizen already has an active/pending live chat
    const [existing] = await db
      .select()
      .from(liveChatsTable)
      .where(and(
        eq(liveChatsTable.citizenId, ticket.citizenId),
        inArray(liveChatsTable.status, ["pending", "active", "citizen_afk"])
      ))
      .limit(1);

    if (existing) {
      res.status(409).json({ error: "Citizen already in an active live chat", activeLiveChatId: existing.id, activeTicketId: existing.ticketId });
      return;
    }

    const [liveChat] = await db
      .insert(liveChatsTable)
      .values({ ticketId, citizenId: ticket.citizenId, operatorId: operator.id, status: "pending" })
      .returning();

    await db.update(ticketsTable)
      .set({ status: "in_progress", updatedAt: new Date() })
      .where(eq(ticketsTable.id, ticketId));

    res.json(liveChat);
  } catch (err) {
    req.log.error({ err }, "Failed to enable live chat");
    res.status(500).json({ error: "Failed to enable live chat" });
  }
});

// ── Citizen: get own active live chat (for polling / forced redirect) ─────────
router.get("/live-chat/my-active", requireCitizenAuth, async (req, res) => {
  try {
    const citizen = (req as any).citizen;

    const [liveChat] = await db
      .select()
      .from(liveChatsTable)
      .where(and(
        eq(liveChatsTable.citizenId, citizen.id),
        inArray(liveChatsTable.status, ["pending", "active", "citizen_afk"])
      ))
      .limit(1);

    if (!liveChat) { res.json(null); return; }

    const [ticket] = await db.select().from(ticketsTable).where(eq(ticketsTable.id, liveChat.ticketId)).limit(1);
    const [operator] = await db
      .select({ id: operatorsTable.id, displayName: operatorsTable.displayName })
      .from(operatorsTable).where(eq(operatorsTable.id, liveChat.operatorId)).limit(1);

    res.json({ ...liveChat, ticket, operator });
  } catch (err) {
    req.log.error({ err }, "Failed to get active live chat");
    res.status(500).json({ error: "Failed to get active live chat" });
  }
});

// ── Operator: get live chat for a specific ticket ───────────────────────────
router.get("/live-chat/ticket/:ticketId", requireOperatorAuth, async (req, res) => {
  try {
    const ticketId = Number(req.params.ticketId);
    const [liveChat] = await db
      .select()
      .from(liveChatsTable)
      .where(and(
        eq(liveChatsTable.ticketId, ticketId),
        inArray(liveChatsTable.status, ["pending", "active", "citizen_afk"])
      ))
      .limit(1);
    res.json(liveChat ?? null);
  } catch (err) {
    req.log.error({ err }, "Failed to get ticket live chat");
    res.status(500).json({ error: "Failed" });
  }
});

// ── Operator: check if citizen has ANY active live chat (blocks button on other tickets) ──
router.get("/live-chat/citizen-status/:citizenId", requireOperatorAuth, async (req, res) => {
  try {
    const citizenId = Number(req.params.citizenId);
    const [liveChat] = await db
      .select()
      .from(liveChatsTable)
      .where(and(
        eq(liveChatsTable.citizenId, citizenId),
        inArray(liveChatsTable.status, ["pending", "active", "citizen_afk"])
      ))
      .limit(1);
    res.json({ hasActiveLiveChat: !!liveChat, activeLiveChatId: liveChat?.id ?? null, activeTicketId: liveChat?.ticketId ?? null });
  } catch (err) {
    req.log.error({ err }, "Failed to get citizen status");
    res.status(500).json({ error: "Failed" });
  }
});

// ── Get live chat detail + messages ─────────────────────────────────────────
router.get("/live-chat/:id", async (req, res) => {
  try {
    const user = await getSessionUser(req);
    if (!user) { res.status(401).json({ error: "Authentication required" }); return; }

    const id = Number(req.params.id);
    const [liveChat] = await db.select().from(liveChatsTable).where(eq(liveChatsTable.id, id)).limit(1);
    if (!liveChat) { res.status(404).json({ error: "Live chat not found" }); return; }

    if (user.type === "citizen" && liveChat.citizenId !== user.citizen.id) { res.status(403).json({ error: "Access denied" }); return; }
    if (user.type === "operator" && liveChat.operatorId !== user.operator.id) { res.status(403).json({ error: "Access denied" }); return; }

    const messages = await db.select().from(liveChatMessagesTable).where(eq(liveChatMessagesTable.liveChatId, id));
    const [ticket] = await db.select().from(ticketsTable).where(eq(ticketsTable.id, liveChat.ticketId)).limit(1);
    const [citizen] = await db.select({ id: citizensTable.id, name: citizensTable.name }).from(citizensTable).where(eq(citizensTable.id, liveChat.citizenId)).limit(1);
    const [operator] = await db.select({ id: operatorsTable.id, displayName: operatorsTable.displayName }).from(operatorsTable).where(eq(operatorsTable.id, liveChat.operatorId)).limit(1);

    const lastSeen = liveChat.citizenLastSeenAt ? new Date(liveChat.citizenLastSeenAt).getTime() : null;
    const citizenAFK = !lastSeen || (Date.now() - lastSeen > AFK_THRESHOLD_MS);
    const citizenJustReturned = !!lastSeen && (Date.now() - lastSeen < RETURNED_THRESHOLD_MS) && liveChat.status === "citizen_afk";

    res.json({ ...liveChat, messages, ticket, citizen, operator, citizenAFK, citizenJustReturned });
  } catch (err) {
    req.log.error({ err }, "Failed to get live chat");
    res.status(500).json({ error: "Failed" });
  }
});

// ── Send message ─────────────────────────────────────────────────────────────
router.post("/live-chat/:id/messages", async (req, res) => {
  try {
    const user = await getSessionUser(req);
    if (!user) { res.status(401).json({ error: "Authentication required" }); return; }

    const id = Number(req.params.id);
    const { content } = req.body;
    if (!content?.trim()) { res.status(400).json({ error: "Content required" }); return; }

    const [liveChat] = await db.select().from(liveChatsTable).where(eq(liveChatsTable.id, id)).limit(1);
    if (!liveChat) { res.status(404).json({ error: "Not found" }); return; }
    if (liveChat.status === "ended") { res.status(400).json({ error: "Live chat has ended" }); return; }

    if (user.type === "citizen" && liveChat.citizenId !== user.citizen.id) { res.status(403).json({ error: "Access denied" }); return; }
    if (user.type === "operator" && liveChat.operatorId !== user.operator.id) { res.status(403).json({ error: "Access denied" }); return; }

    // Block citizen from sending when status is citizen_afk (must wait for operator to resume)
    if (user.type === "citizen" && liveChat.status === "citizen_afk") {
      res.status(403).json({ error: "Chat paused. Please wait for the operator to resume the session." });
      return;
    }

    const senderType = user.type;
    const senderId = user.type === "citizen" ? user.citizen.id : user.operator.id;
    const senderName = user.type === "citizen" ? user.citizen.name : user.operator.displayName;

    const [message] = await db
      .insert(liveChatMessagesTable)
      .values({ liveChatId: id, senderType, senderId, senderName, content: content.trim() })
      .returning();

    // Citizen sending → update last seen + set active if was pending
    if (user.type === "citizen") {
      const newStatus = liveChat.status === "pending" ? "active" : liveChat.status;
      await db.update(liveChatsTable)
        .set({ citizenLastSeenAt: new Date(), status: newStatus, updatedAt: new Date() })
        .where(eq(liveChatsTable.id, id));
    }

    res.json({ message });
  } catch (err) {
    req.log.error({ err }, "Failed to send message");
    res.status(500).json({ error: "Failed" });
  }
});

// ── Citizen heartbeat ─────────────────────────────────────────────────────────
router.post("/live-chat/:id/heartbeat", requireCitizenAuth, async (req, res) => {
  try {
    const citizen = (req as any).citizen;
    const id = Number(req.params.id);

    const [liveChat] = await db.select().from(liveChatsTable).where(eq(liveChatsTable.id, id)).limit(1);
    if (!liveChat) { res.status(404).json({ error: "Not found" }); return; }
    if (liveChat.citizenId !== citizen.id) { res.status(403).json({ error: "Access denied" }); return; }
    if (liveChat.status === "ended") { res.json({ status: "ended" }); return; }

    const previousStatus = liveChat.status;
    // Do NOT auto-change citizen_afk back to active — operator must resume
    // Just update last seen timestamp so operator can see citizen is back
    await db.update(liveChatsTable)
      .set({ citizenLastSeenAt: new Date(), updatedAt: new Date() })
      .where(eq(liveChatsTable.id, id));

    res.json({ status: liveChat.status, previousStatus });
  } catch (err) {
    req.log.error({ err }, "Heartbeat failed");
    res.status(500).json({ error: "Heartbeat failed" });
  }
});

// ── Operator: check/update citizen presence ───────────────────────────────────
router.post("/live-chat/:id/check-presence", requireOperatorAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [liveChat] = await db.select().from(liveChatsTable).where(eq(liveChatsTable.id, id)).limit(1);
    if (!liveChat) { res.status(404).json({ error: "Not found" }); return; }
    if (liveChat.status === "ended") { res.json({ status: "ended", citizenAFK: true, citizenJustReturned: false }); return; }

    const lastSeen = liveChat.citizenLastSeenAt ? new Date(liveChat.citizenLastSeenAt).getTime() : null;
    const citizenAFK = !lastSeen || (Date.now() - lastSeen > AFK_THRESHOLD_MS);
    const citizenJustReturned = !!lastSeen && (Date.now() - lastSeen < RETURNED_THRESHOLD_MS) && liveChat.status === "citizen_afk";

    const previousStatus = liveChat.status;

    // If citizen went AFK (active → citizen_afk)
    if (citizenAFK && liveChat.status === "active") {
      await db.update(liveChatsTable)
        .set({ status: "citizen_afk", updatedAt: new Date() })
        .where(eq(liveChatsTable.id, id));
      res.json({ status: "citizen_afk", previousStatus: "active", citizenAFK: true, citizenJustReturned: false });
      return;
    }

    res.json({ status: liveChat.status, previousStatus, citizenAFK, citizenJustReturned });
  } catch (err) {
    req.log.error({ err }, "Check presence failed");
    res.status(500).json({ error: "Failed" });
  }
});

// ── Operator: resume chat after citizen returns from AFK ──────────────────────
router.post("/live-chat/:id/resume", requireOperatorAuth, async (req, res) => {
  try {
    const operator = (req as any).operator;
    const id = Number(req.params.id);

    const [liveChat] = await db.select().from(liveChatsTable).where(eq(liveChatsTable.id, id)).limit(1);
    if (!liveChat) { res.status(404).json({ error: "Not found" }); return; }
    if (liveChat.operatorId !== operator.id) { res.status(403).json({ error: "Access denied" }); return; }
    if (liveChat.status !== "citizen_afk") { res.status(400).json({ error: "Chat is not in AFK state" }); return; }

    const [updated] = await db.update(liveChatsTable)
      .set({ status: "active", updatedAt: new Date() })
      .where(eq(liveChatsTable.id, id))
      .returning();

    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Resume failed");
    res.status(500).json({ error: "Failed to resume" });
  }
});

// ── End live chat (citizen or operator) ──────────────────────────────────────
router.post("/live-chat/:id/end", async (req, res) => {
  try {
    const user = await getSessionUser(req);
    if (!user) { res.status(401).json({ error: "Authentication required" }); return; }

    const id = Number(req.params.id);
    const [liveChat] = await db.select().from(liveChatsTable).where(eq(liveChatsTable.id, id)).limit(1);
    if (!liveChat) { res.status(404).json({ error: "Not found" }); return; }

    if (user.type === "citizen" && liveChat.citizenId !== user.citizen.id) { res.status(403).json({ error: "Access denied" }); return; }
    if (user.type === "operator" && liveChat.operatorId !== user.operator.id) { res.status(403).json({ error: "Access denied" }); return; }

    const [updated] = await db.update(liveChatsTable)
      .set({ status: "ended", endedAt: new Date(), updatedAt: new Date() })
      .where(eq(liveChatsTable.id, id))
      .returning();

    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to end live chat");
    res.status(500).json({ error: "Failed" });
  }
});

// ── Citizen: get all own tickets ─────────────────────────────────────────────
router.get("/my-tickets", requireCitizenAuth, async (req, res) => {
  try {
    const citizen = (req as any).citizen;
    const tickets = await db
      .select()
      .from(ticketsTable)
      .where(eq(ticketsTable.citizenId, citizen.id));
    res.json(tickets);
  } catch (err) {
    req.log.error({ err }, "Failed to get my tickets");
    res.status(500).json({ error: "Failed" });
  }
});

export default router;
