import { db, operatorsTable } from "@workspace/db";
import { scrypt, randomBytes } from "crypto";
import { promisify } from "util";

const scryptAsync = promisify(scrypt);

async function hashSecret(secret: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(secret, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

const adminPassword    = process.env.SEED_ADMIN_PASSWORD    ?? "Admin@123";
const operatorPassword = process.env.SEED_OPERATOR_PASSWORD ?? "Operator@123";

const operators = [
  { username: "admin",     password: adminPassword,    displayName: "Admin User",    role: "admin" },
  { username: "operator1", password: operatorPassword, displayName: "Rahul Sharma",  role: "operator" },
  { username: "operator2", password: operatorPassword, displayName: "Priya Singh",   role: "operator" },
];

async function seed() {
  console.log("Seeding operators...");
  for (const op of operators) {
    const passwordHash = await hashSecret(op.password);
    await db
      .insert(operatorsTable)
      .values({ username: op.username, passwordHash, displayName: op.displayName, role: op.role })
      .onConflictDoUpdate({
        target: operatorsTable.username,
        set: { displayName: op.displayName, role: op.role },
      });
    console.log(`  ✓ ${op.username}`);
  }
  console.log("Done!");
  process.exit(0);
}

seed().catch((err) => { console.error(err); process.exit(1); });
