import { Router, type IRouter } from "express";
import { db, ticketsTable, departmentsTable } from "@workspace/db";
import { TriageCitizenQueryBody } from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";
import { eq, sql } from "drizzle-orm";

const router: IRouter = Router();

const SYSTEM_PROMPT = `You are GovAssistOps — an AI triage engine for Indian government citizen complaints. Citizens write in informal Hinglish (mixed Hindi+English). Your job is to:

1. Understand their complaint regardless of spelling, grammar, or language mix
2. Identify the correct government department responsible
3. Extract the core intent and urgency
4. Generate a concise English summary for government operators
5. Generate an empathetic Hinglish reply for the citizen

Department mapping (use these codes exactly):
- CEA: Central Electricity Authority — power cuts, electricity bills, meter issues ("light gyi", "bijli nahi", "current nahi")
- NREGA: National Rural Employment Guarantee Act — job cards, wages not received, work not given ("kaam nahi mila", "paisa nahi aaya NREGA")  
- PDS: Public Distribution System — ration card, ration shop, food grains ("ration nahi mila", "rashan card", "anaj")
- UIDAI: Unique Identification Authority of India — Aadhaar card, biometric, KYC ("aadhaar card", "biometric fail", "kyc")
- PMKISAN: PM Kisan Samman Nidhi — farmer income support, kisan payment ("paisa nahi aaya", "kisan samman", "PM kisan")
- MoHFW: Ministry of Health and Family Welfare — hospital, health center, medicine, doctor ("hospital", "dawai", "doctor nahi", "sehat")
- MoRD: Ministry of Rural Development — rural roads, PMGSY, village development
- IRCTC: Indian Railway Catering and Tourism — train tickets, reservation, railway complaints ("train", "ticket", "railway")
- MCA: Ministry of Corporate Affairs — business registration, company issues
- GENERAL: General/Unknown — cannot determine specific department

Intent types:
- status_check: checking status of something (payment, card, application)
- eligibility_check: asking if they qualify for a scheme
- grievance: formal complaint about denial/delay of entitled benefits  
- complaint: complaint about service quality or behavior
- information_request: asking for information about how to apply/register
- unclear: cannot determine intent

Urgency scoring (1-5):
- 1: Informational query, no urgency
- 2: General complaint, can wait
- 3: Delayed benefit or service disruption affecting daily life
- 4: Multiple people affected, critical service failure, or vulnerable person involved
- 5: Health/safety risk, elderly/child/pregnant woman affected, extended critical disruption

You MUST respond with valid JSON only, no prose:
{
  "intent": "grievance",
  "departmentCode": "CEA",
  "departmentName": "Central Electricity Authority",
  "urgencyScore": 3,
  "aiSummary": "Citizen reports electricity outage for 2 days in their area. No response from local DISCOM.",
  "reply": "Bhai, samajh gaye! Bijli ki problem serious hai. Hum isko CEA ke paas forward kar rahe hain. Aapka ticket number mil jayega.",
  "tags": ["electricity", "outage", "service-disruption"]
}`;

router.post("/triage", async (req, res) => {
  try {
    const parsed = TriageCitizenQueryBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request body" });
      return;
    }

    const { message, inputMethod } = parsed.data;

    // Call AI for triage
    let triageResult: {
      intent: string;
      departmentCode: string;
      departmentName: string;
      urgencyScore: number;
      aiSummary: string;
      reply: string;
      tags: string[];
    };

    try {
      const completion = await openai.chat.completions.create({
        model: "gpt-5.4",
        max_completion_tokens: 1024,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: `Citizen query: "${message}"\n\nRespond with JSON only.`,
          },
        ],
      });

      const raw = completion.choices[0]?.message?.content ?? "{}";
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      triageResult = JSON.parse(jsonMatch ? jsonMatch[0] : raw);
    } catch (aiErr) {
      req.log.error({ aiErr }, "AI triage failed, using fallback");
      triageResult = {
        intent: "unclear",
        departmentCode: "GENERAL",
        departmentName: "General",
        urgencyScore: 2,
        aiSummary: `Citizen query: "${message.slice(0, 200)}"`,
        reply:
          "Aapki baat samajh li gayi hai. Hum isko review kar rahe hain aur jald hi aapko update milega.",
        tags: [],
      };
    }

    // Look up department name from DB if possible
    const depts = await db
      .select()
      .from(departmentsTable)
      .where(eq(departmentsTable.code, triageResult.departmentCode))
      .limit(1);

    const departmentName =
      depts[0]?.name ?? triageResult.departmentName ?? triageResult.departmentCode;

    // Create the ticket
    const [ticket] = await db
      .insert(ticketsTable)
      .values({
        citizenQuery: message,
        aiSummary: triageResult.aiSummary,
        intent: triageResult.intent as any,
        departmentCode: triageResult.departmentCode,
        departmentName,
        urgencyScore: Math.min(5, Math.max(1, triageResult.urgencyScore)),
        tags: triageResult.tags ?? [],
        inputMethod: (inputMethod as any) ?? "text",
      })
      .returning();

    res.json({
      reply: triageResult.reply,
      intent: triageResult.intent,
      departmentCode: triageResult.departmentCode,
      departmentName,
      urgencyScore: ticket.urgencyScore,
      aiSummary: triageResult.aiSummary,
      ticketId: ticket.id,
      tags: triageResult.tags ?? [],
    });
  } catch (err) {
    req.log.error({ err }, "Triage failed");
    res.status(500).json({ error: "Triage failed" });
  }
});

export default router;
