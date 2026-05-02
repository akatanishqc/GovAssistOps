import type { Request, Response, NextFunction } from "express";
import { db, sessionsTable, citizensTable, operatorsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export async function getSessionUser(req: Request) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7);
  if (!token) return null;

  const [session] = await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.token, token));

  if (!session || session.expiresAt < new Date()) return null;

  if (session.userType === "citizen") {
    const [citizen] = await db.select().from(citizensTable).where(eq(citizensTable.id, session.userId));
    if (!citizen) return null;
    return { type: "citizen" as const, session, citizen };
  } else {
    const [operator] = await db.select().from(operatorsTable).where(eq(operatorsTable.id, session.userId));
    if (!operator) return null;
    return { type: "operator" as const, session, operator };
  }
}

export async function requireCitizenAuth(req: Request, res: Response, next: NextFunction) {
  const user = await getSessionUser(req);
  if (!user || user.type !== "citizen") {
    res.status(401).json({ error: "Citizen authentication required" });
    return;
  }
  (req as any).citizen = user.citizen;
  next();
}

export async function requireOperatorAuth(req: Request, res: Response, next: NextFunction) {
  const user = await getSessionUser(req);
  if (!user || user.type !== "operator") {
    res.status(401).json({ error: "Operator authentication required" });
    return;
  }
  (req as any).operator = user.operator;
  next();
}
