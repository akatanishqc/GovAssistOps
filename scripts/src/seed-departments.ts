import { db, departmentsTable } from "@workspace/db";
import { sql } from "drizzle-orm";

const departments = [
  {
    code: "CEA",
    name: "Central Electricity Authority",
    category: "Energy & Power",
    keywords: [
      "bijli", "electricity", "light", "current", "power", "bill", "meter",
      "discom", "transformer", "wiring", "voltage", "outage", "cut"
    ],
  },
  {
    code: "NREGA",
    name: "National Rural Employment Guarantee Act",
    category: "Rural Employment",
    keywords: [
      "nrega", "mgnrega", "job card", "kaam", "work", "wages", "mazdoor",
      "rozgar", "100 din", "employment", "rural", "gram panchayat"
    ],
  },
  {
    code: "PDS",
    name: "Public Distribution System",
    category: "Food & Nutrition",
    keywords: [
      "ration", "rashan", "anaj", "gehu", "chawal", "wheat", "rice",
      "ration card", "fair price shop", "kerosene", "food grain", "BPL"
    ],
  },
  {
    code: "UIDAI",
    name: "Unique Identification Authority of India",
    category: "Identity & Documentation",
    keywords: [
      "aadhaar", "aadhar", "biometric", "KYC", "fingerprint", "iris",
      "enrollment", "update", "name change", "address update", "UID"
    ],
  },
  {
    code: "PMKISAN",
    name: "PM Kisan Samman Nidhi",
    category: "Agriculture & Farmer Welfare",
    keywords: [
      "pm kisan", "kisan", "farmer", "installment", "kist", "paisa",
      "beneficiary", "account", "DBT", "samman nidhi", "agriculture payment"
    ],
  },
  {
    code: "MoHFW",
    name: "Ministry of Health and Family Welfare",
    category: "Health",
    keywords: [
      "hospital", "health", "doctor", "nurse", "medicine", "dawai",
      "clinic", "PHC", "ambulance", "vaccination", "sehat", "treatment",
      "ayushman", "PMJAY", "janani"
    ],
  },
  {
    code: "MoRD",
    name: "Ministry of Rural Development",
    category: "Rural Development",
    keywords: [
      "sadak", "road", "PMGSY", "housing", "PMAY", "gramin", "village",
      "pradhan mantri awas", "infrastructure", "nali", "drain", "panchayat"
    ],
  },
  {
    code: "IRCTC",
    name: "Indian Railway Catering and Tourism Corporation",
    category: "Railways & Transport",
    keywords: [
      "train", "railway", "ticket", "reservation", "seat", "platform",
      "station", "TTE", "refund", "PNR", "coach", "berth", "express"
    ],
  },
  {
    code: "MCA",
    name: "Ministry of Corporate Affairs",
    category: "Business & Commerce",
    keywords: [
      "company", "registration", "MCA", "ROC", "business", "LLP",
      "director", "incorporation", "compliance", "annual return"
    ],
  },
  {
    code: "GENERAL",
    name: "General / Unknown Department",
    category: "General",
    keywords: ["other", "general", "unknown", "misc"],
  },
];

async function seed() {
  console.log("Seeding departments...");

  for (const dept of departments) {
    await db
      .insert(departmentsTable)
      .values(dept)
      .onConflictDoUpdate({
        target: departmentsTable.code,
        set: {
          name: dept.name,
          category: dept.category,
          keywords: dept.keywords,
        },
      });
    console.log(`  - Seeded: ${dept.code} (${dept.name})`);
  }

  console.log("Done!");
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
