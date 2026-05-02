import { Router, type IRouter } from "express";
import { db, citizensTable, operatorsTable, sessionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { hashSecret, verifySecret, generateToken, sessionExpiresAt } from "../lib/auth-utils";
import { getSessionUser } from "../middleware/auth";

const router: IRouter = Router();

// POST /api/auth/citizen/login
router.post("/auth/citizen/login", async (req, res) => {
  try {
    const { name, aadhaar } = req.body;

    if (!name?.trim()) {
      res.status(400).json({ error: "Name is required" });
      return;
    }
    if (!aadhaar || !/^\d{12}$/.test(aadhaar.toString())) {
      res.status(400).json({ error: "Aadhaar must be exactly 12 digits" });
      return;
    }

    const aadhaarStr = aadhaar.toString();
    const aadhaarLast4 = aadhaarStr.slice(-4);

    // Find all citizens and check aadhaar hash
    const allCitizens = await db.select().from(citizensTable);
    let citizen = null;

    for (const c of allCitizens) {
      const match = await verifySecret(aadhaarStr, c.aadhaarHash);
      if (match) {
        citizen = c;
        break;
      }
    }

    if (!citizen) {
      // Create new citizen
      const aadhaarHash = await hashSecret(aadhaarStr);
      const [newCitizen] = await db
        .insert(citizensTable)
        .values({ name: name.trim(), aadhaarHash, aadhaarLast4 })
        .returning();
      citizen = newCitizen;
    }

    // Create session
    const token = generateToken();
    await db.insert(sessionsTable).values({
      token,
      userType: "citizen",
      userId: citizen.id,
      expiresAt: sessionExpiresAt(),
    });

    res.json({
      token,
      userType: "citizen",
      citizenId: citizen.id,
      name: citizen.name,
      aadhaarLast4: citizen.aadhaarLast4,
      preferredLanguage: citizen.preferredLanguage,
    });
  } catch (err) {
    req.log.error({ err }, "Citizen login failed");
    res.status(500).json({ error: "Login failed" });
  }
});

// POST /api/auth/operator/login
router.post("/auth/operator/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username?.trim() || !password?.trim()) {
      res.status(400).json({ error: "Username and password are required" });
      return;
    }

    const [operator] = await db
      .select()
      .from(operatorsTable)
      .where(eq(operatorsTable.username, username.trim().toLowerCase()));

    if (!operator) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }

    const valid = await verifySecret(password, operator.passwordHash);
    if (!valid) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }

    const token = generateToken();
    await db.insert(sessionsTable).values({
      token,
      userType: "operator",
      userId: operator.id,
      expiresAt: sessionExpiresAt(),
    });

    res.json({
      token,
      userType: "operator",
      operatorId: operator.id,
      username: operator.username,
      displayName: operator.displayName,
      role: operator.role,
    });
  } catch (err) {
    req.log.error({ err }, "Operator login failed");
    res.status(500).json({ error: "Login failed" });
  }
});

// GET /api/auth/me
router.get("/auth/me", async (req, res) => {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }

    if (user.type === "citizen") {
      res.json({
        userType: "citizen",
        citizenId: user.citizen.id,
        name: user.citizen.name,
        aadhaarLast4: user.citizen.aadhaarLast4,
        preferredLanguage: user.citizen.preferredLanguage,
      });
    } else {
      res.json({
        userType: "operator",
        operatorId: user.operator.id,
        username: user.operator.username,
        displayName: user.operator.displayName,
        role: user.operator.role,
      });
    }
  } catch (err) {
    req.log.error({ err }, "Auth/me failed");
    res.status(500).json({ error: "Failed to get user" });
  }
});

// POST /api/auth/logout
router.post("/auth/logout", async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith("Bearer ")) {
      const token = authHeader.slice(7);
      await db.delete(sessionsTable).where(eq(sessionsTable.token, token));
    }
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Logout failed");
    res.status(500).json({ error: "Logout failed" });
  }
});

// PATCH /api/auth/citizen/language
router.patch("/auth/citizen/language", async (req, res) => {
  try {
    const user = await getSessionUser(req);
    if (!user || user.type !== "citizen") {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    const { language } = req.body;
    if (!language) {
      res.status(400).json({ error: "Language is required" });
      return;
    }
    await db
      .update(citizensTable)
      .set({ preferredLanguage: language })
      .where(eq(citizensTable.id, user.citizen.id));
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Language update failed");
    res.status(500).json({ error: "Failed to update language" });
  }
});

export default router;
