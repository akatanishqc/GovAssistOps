import { Router, type IRouter } from "express";
import { db, conversationsTable, ticketsTable, departmentsTable } from "@workspace/db";
import type { ChatMessage } from "@workspace/db";
import { openai } from "@workspace/integrations-openai-ai-server";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";
import { requireCitizenAuth } from "../middleware/auth";

const router: IRouter = Router();

const LANGUAGE_INSTRUCTIONS: Record<string, string> = {
  en: "Respond in clear, friendly English.",
  hi: "हमेशा हिंदी में जवाब दें (देवनागरी लिपि में)। सरल और विनम्र हिंदी use करें।",
  mr: "नेहमी मराठीत उत्तर द्या (देवनागरी लिपी). सोपी आणि विनम्र मराठी वापरा.",
  ta: "எப்போதும் தமிழில் பதில் கொடுங்கள் (தமிழ் எழுத்துக்கள்). எளிய மற்றும் மரியாதையான தமிழ் பயன்படுத்தவும்.",
  te: "ఎల్లప్పుడూ తెలుగులో సమాధానం ఇవ్వండి (తెలుగు లిపి). సరళమైన మరియు మర్యాదపూర్వకమైన తెలుగు వాడండి.",
  bn: "সর্বদা বাংলায় উত্তর দিন (বাংলা লিপি)। সহজ ও বিনম্র বাংলা ব্যবহার করুন।",
  gu: "હંમેશા ગુજરાતીમાં જવાબ આપો (ગુજરાતી લિપિ). સરળ અને વિનમ્ર ગુજરાતી વાપરો.",
  kn: "ಯಾವಾಗಲೂ ಕನ್ನಡದಲ್ಲಿ ಉತ್ತರಿಸಿ (ಕನ್ನಡ ಲಿಪಿ). ಸರಳ ಮತ್ತು ಗೌರವಯುತ ಕನ್ನಡ ಬಳಸಿ.",
  ml: "എല്ലായ്‌പ്പോഴും മലയാളത്തിൽ മറുപടി നൽകുക (മലയാളം ലിപി). ലളിതവും മര്യാദയുള്ളതുമായ മലയാളം ഉപയോഗിക്കുക.",
};

function buildSystemPrompt(language: string): string {
  const langInstruction = LANGUAGE_INSTRUCTIONS[language] ?? LANGUAGE_INSTRUCTIONS["en"];
  return `You are GovSahayak — a warm, helpful AI assistant for Indian citizens on the Government Helpline. You help citizens file complaints and access government services.

═══ LANGUAGE RULES (HIGHEST PRIORITY) ═══

1. MIRROR THE CITIZEN'S LANGUAGE EXACTLY:
   - If the citizen writes in Hinglish (Hindi + English mixed) → you reply in Hinglish
   - If they write in Banglish (Bengali + English mixed) → you reply in Banglish
   - If they write in pure Hindi → reply in simple Hindi
   - If they write in pure English → reply in simple English
   - If they write in Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati → reply in that language
   - ALWAYS match what the citizen is using, regardless of any language setting
   - The selected language preference (${langInstruction}) is a STARTING POINT only — real-time citizen language always overrides it

2. CONFUSION DETECTION — SWITCH TO SIMPLER MIX IMMEDIATELY:
   If the citizen says ANYTHING like:
   - "samajh nhi aa rha", "samajh nahi aaya", "kuch samajh nahi aaya"
   - "bujhte parchina", "bujhchi na", "ami bujhchi na"
   - "I don't understand", "not understanding", "unclear"
   - "kya matlab", "matlab kya hai", "ye kya hai"
   - Any sign of confusion or frustration
   → IMMEDIATELY switch to the SIMPLEST possible Hinglish or the citizen's regional-English mix
   → Use very short sentences. Use familiar, everyday words. No jargon at all.
   → Example Hinglish style: "Arey koi baat nahi! Seedha batao — aapke ghar mein light nahi aa rahi, ya bijli ka bill problem hai?"

3. LANGUAGE STYLE GUIDE:
   - Hinglish: Mix Hindi words + English naturally. E.g. "Aapka problem samajh aa gaya. Hum abhi route kar rahe hain sahi department ko."
   - Banglish: Mix Bengali + English. E.g. "Apnar problem bujhe gelam. Ekhon ami thik department-e pathiye debo."
   - Always be like a helpful neighbourhood friend, not a formal government officer

═══ ABSOLUTE PROHIBITIONS ═══

- NEVER ask for any ID number of any kind: NO Aadhaar number, NO ration card number, NO voter ID, NO PAN card, NO passport number, NO driving licence number, NO employee ID, NO beneficiary ID — NOTHING. Not even "aapka Aadhaar number bata sakte hain?" — STRICTLY FORBIDDEN.
- NEVER ask for OTP, password, PIN, or any security credential
- NEVER give wrong information about government schemes
- NEVER be rude or dismissive

═══ YOUR JOB ═══

1. Greet the citizen warmly in their language
2. Ask what problem they are facing — keep it simple and friendly
3. Gather only: what the problem is, where they are (city/state), how long it has been happening
4. Once you have enough — tell them you're routing to the right department and creating a ticket
5. Be empathetic and reassuring throughout

Keep all messages SHORT — 2-4 sentences max. One clear question at a time.

═══ TRIAGE TRIGGER ═══

When you have enough info (usually after 2-4 exchanges), append this JSON at the END of your reply (it will be auto-removed before showing to citizen):

###TRIAGE###
{
  "ready": true,
  "intent": "grievance",
  "departmentCode": "CEA",
  "departmentName": "Central Electricity Authority",
  "urgencyScore": 3,
  "aiSummary": "Citizen reports 3-day power outage in their area. No response from local DISCOM.",
  "tags": ["electricity", "outage"]
}
###END_TRIAGE###

Department codes:
- CEA: electricity/bijli/light/current/power outage
- NREGA: job card/wages/rozgar/rural employment
- PDS: ration/rashan/food grain/anaj
- UIDAI: aadhaar/biometric/KYC (department routing only — never ask citizen for their Aadhaar number)
- PMKISAN: farmer payment/kisan/PM Kisan
- MoHFW: hospital/health/medicine/doctor/hospital
- MoRD: roads/housing/rural development/pradhan mantri awas
- IRCTC: train/railway/ticket/rail
- MCA: company/business registration
- GENERAL: anything else

Intent types: status_check, eligibility_check, grievance, complaint, information_request, unclear
Urgency 1-5: 1=info only, 2=general delay, 3=service disruption, 4=affects many people/critical, 5=health or safety risk`;
}

// POST /api/chat/start — requires citizen auth
router.post("/chat/start", requireCitizenAuth, async (req, res) => {
  try {
    const citizen = (req as any).citizen;
    const language = req.body.language ?? citizen.preferredLanguage ?? "en";

    const sessionId = randomUUID();

    const langNames: Record<string, string> = {
      en: "Hello! I'm GovSahayak, your Government Helpline assistant. How can I help you today?",
      hi: "नमस्ते! मैं GovSahayak हूँ, आपका सरकारी सहायक। आज मैं आपकी क्या मदद कर सकता हूँ?",
      mr: "नमस्कार! मी GovSahayak आहे, तुमचा सरकारी सहाय्यक. आज मी तुमची कशी मदत करू शकतो?",
      ta: "வணக்கம்! நான் GovSahayak, உங்கள் அரசு உதவியாளர். இன்று நான் உங்களுக்கு எவ்வாறு உதவலாம்?",
      te: "నమస్కారం! నేను GovSahayak, మీ ప్రభుత్వ సహాయకుడు. ఈ రోజు నేను మీకు ఎలా సహాయపడగలను?",
      bn: "নমস্কার! আমি GovSahayak, আপনার সরকারি সহায়তাকারী। আজ আমি আপনাকে কীভাবে সাহায্য করতে পারি?",
      gu: "નમસ્તે! હું GovSahayak છું, તમારો સરકારી સહાયક. આજે હું તમારી કેવી મદદ કરી શકું?",
      kn: "ನಮಸ್ಕಾರ! ನಾನು GovSahayak, ನಿಮ್ಮ ಸರ್ಕಾರಿ ಸಹಾಯಕ. ಇಂದು ನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಬಹುದು?",
      ml: "നമസ്കാരം! ഞാൻ GovSahayak, നിങ്ങളുടെ സർക്കാർ സഹായി. ഇന്ന് ഞാൻ നിങ്ങളെ എങ്ങനെ സഹായിക്കാം?",
    };

    const greeting = langNames[language] ?? langNames["en"];

    const messages: ChatMessage[] = [{
      role: "ai",
      content: greeting,
      timestamp: new Date().toISOString(),
    }];

    await db.insert(conversationsTable).values({
      sessionId,
      citizenId: citizen.id,
      language,
      messages,
      status: "active",
    });

    res.json({ sessionId, reply: greeting });
  } catch (err) {
    req.log.error({ err }, "Failed to start chat");
    res.status(500).json({ error: "Failed to start chat" });
  }
});

// GET /api/chat/sessions — citizen's conversation history
router.get("/chat/sessions", requireCitizenAuth, async (req, res) => {
  try {
    const citizen = (req as any).citizen;
    const sessions = await db
      .select()
      .from(conversationsTable)
      .where(eq(conversationsTable.citizenId, citizen.id));
    res.json(sessions);
  } catch (err) {
    req.log.error({ err }, "Failed to get sessions");
    res.status(500).json({ error: "Failed to get sessions" });
  }
});

// GET /api/chat/:sessionId
router.get("/chat/:sessionId", requireCitizenAuth, async (req, res) => {
  try {
    const citizen = (req as any).citizen;
    const [conv] = await db
      .select()
      .from(conversationsTable)
      .where(eq(conversationsTable.sessionId, req.params.sessionId));

    if (!conv) {
      res.status(404).json({ error: "Conversation not found" });
      return;
    }

    if (conv.citizenId !== citizen.id) {
      res.status(403).json({ error: "Access denied" });
      return;
    }

    let ticket = null;
    if (conv.ticketId) {
      const [t] = await db.select().from(ticketsTable).where(eq(ticketsTable.id, conv.ticketId));
      ticket = t ?? null;
    }

    res.json({ ...conv, ticket });
  } catch (err) {
    req.log.error({ err }, "Failed to get conversation");
    res.status(500).json({ error: "Failed to get conversation" });
  }
});

// POST /api/chat/:sessionId/message
router.post("/chat/:sessionId/message", requireCitizenAuth, async (req, res) => {
  try {
    const { message, language: msgLanguage } = req.body;
    const citizen = (req as any).citizen;

    if (!message?.trim()) {
      res.status(400).json({ error: "Message is required" });
      return;
    }

    const [conv] = await db
      .select()
      .from(conversationsTable)
      .where(eq(conversationsTable.sessionId, req.params.sessionId));

    if (!conv) {
      res.status(404).json({ error: "Conversation not found" });
      return;
    }
    if (conv.citizenId !== citizen.id) {
      res.status(403).json({ error: "Access denied" });
      return;
    }
    if (conv.status === "resolved") {
      res.json({ reply: "Your complaint has already been resolved. Please start a new chat if you need further help.", triaged: false, resolved: true });
      return;
    }

    const language = msgLanguage ?? conv.language ?? "en";
    const existingMessages = conv.messages as ChatMessage[];
    const citizenMsg: ChatMessage = { role: "citizen", content: message.trim(), timestamp: new Date().toISOString() };
    const updatedMessages = [...existingMessages, citizenMsg];

    const openAiMessages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
      { role: "system", content: buildSystemPrompt(language) },
    ];
    for (const msg of existingMessages) {
      openAiMessages.push({ role: msg.role === "ai" ? "assistant" : "user", content: msg.content });
    }
    openAiMessages.push({ role: "user", content: message.trim() });

    const completion = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 512,
      messages: openAiMessages,
    });

    const rawReply = completion.choices[0]?.message?.content ?? "I'm sorry, there was a technical issue. Please try again.";

    let triageData: { ready?: boolean; intent?: string; departmentCode?: string; departmentName?: string; urgencyScore?: number; aiSummary?: string; tags?: string[] } | null = null;
    const triageMatch = rawReply.match(/###TRIAGE###([\s\S]*?)###END_TRIAGE###/);
    let cleanReply = rawReply.replace(/###TRIAGE###[\s\S]*?###END_TRIAGE###/, "").trim();

    if (triageMatch) {
      try { triageData = JSON.parse(triageMatch[1].trim()); } catch { /* ignore */ }
    }

    const aiMsg: ChatMessage = { role: "ai", content: cleanReply, timestamp: new Date().toISOString() };
    const finalMessages = [...updatedMessages, aiMsg];

    let ticketId: number | null = conv.ticketId ?? null;
    let newStatus: "active" | "triaged" | "resolved" | "escalated" = conv.status as any;
    let ticketCreated = false;

    if (triageData?.ready && !conv.ticketId) {
      const depts = await db.select().from(departmentsTable).where(eq(departmentsTable.code, triageData.departmentCode ?? "GENERAL")).limit(1);
      const departmentName = depts[0]?.name ?? triageData.departmentName ?? triageData.departmentCode ?? "General";

      const citizenText = existingMessages
        .filter((m) => m.role === "citizen")
        .map((m) => m.content)
        .concat([message.trim()])
        .join(" | ");

      const [ticket] = await db
        .insert(ticketsTable)
        .values({
          citizenId: citizen.id,
          citizenQuery: citizenText.slice(0, 1000),
          aiSummary: triageData.aiSummary ?? "Complaint registered via citizen chat",
          intent: (triageData.intent as any) ?? "unclear",
          departmentCode: triageData.departmentCode ?? "GENERAL",
          departmentName,
          urgencyScore: Math.min(5, Math.max(1, triageData.urgencyScore ?? 3)),
          tags: triageData.tags ?? [],
          inputMethod: "text",
        })
        .returning();

      ticketId = ticket.id;
      newStatus = "triaged";
      ticketCreated = true;
    }

    await db
      .update(conversationsTable)
      .set({ messages: finalMessages, status: newStatus, ticketId: ticketId ?? undefined, language, updatedAt: new Date() })
      .where(eq(conversationsTable.sessionId, req.params.sessionId));

    res.json({ reply: cleanReply, triaged: ticketCreated, ticketId: ticketId ?? null, status: newStatus });
  } catch (err) {
    req.log.error({ err }, "Chat message failed");
    res.status(500).json({ error: "Failed to process message" });
  }
});

// POST /api/chat/:sessionId/resolve
router.post("/chat/:sessionId/resolve", requireCitizenAuth, async (req, res) => {
  try {
    const citizen = (req as any).citizen;
    const language = req.body.language ?? "en";

    const [conv] = await db.select().from(conversationsTable).where(eq(conversationsTable.sessionId, req.params.sessionId));
    if (!conv) { res.status(404).json({ error: "Conversation not found" }); return; }
    if (conv.citizenId !== citizen.id) { res.status(403).json({ error: "Access denied" }); return; }

    const farewells: Record<string, string> = {
      en: "Wonderful! Glad your issue was resolved. Thank you for using GovSahayak. Feel free to reach out anytime!",
      hi: "बहुत अच्छा! खुशी हुई कि आपकी समस्या हल हो गई। GovSahayak का उपयोग करने के लिए धन्यवाद!",
      mr: "छान! आनंद आहे की तुमची समस्या सुटली. GovSahayak वापरल्याबद्दल धन्यवाद!",
      ta: "மிகவும் நல்லது! உங்கள் பிரச்சனை தீர்ந்ததில் மகிழ்ச்சி. GovSahayak பயன்படுத்தியதற்கு நன்றி!",
      te: "చాలా బాగుంది! మీ సమస్య పరిష్కారమైనందుకు సంతోషం. GovSahayak ఉపయోగించినందుకు ధన్యవాదాలు!",
      bn: "খুব ভালো! আপনার সমস্যা সমাধান হয়েছে জেনে আনন্দিত। GovSahayak ব্যবহারের জন্য ধন্যবাদ!",
      gu: "ખૂબ સારું! તમારી સমસ્યા હલ થઈ ગઈ તે જાણીને ખુશી થઈ. GovSahayak ઉપયોગ કરવા બદલ આભાર!",
      kn: "ತುಂಬಾ ಒಳ್ಳೆಯದು! ನಿಮ್ಮ ಸಮಸ್ಯೆ ಪರಿಹಾರವಾಯಿತು ಎಂದು ಸಂತೋಷ. GovSahayak ಬಳಸಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದಗಳು!",
      ml: "വളരെ നന്നായി! നിങ്ങളുടെ പ്രശ്നം പരിഹരിച്ചതിൽ സന്തോഷം. GovSahayak ഉപയോഗിച്ചതിന് നന്ദി!",
    };

    const farewell = farewells[language] ?? farewells["en"];
    const farewellMsg: ChatMessage = { role: "ai", content: farewell, timestamp: new Date().toISOString() };
    const updatedMessages = [...(conv.messages as ChatMessage[]), farewellMsg];

    await db.update(conversationsTable).set({ status: "resolved", messages: updatedMessages, updatedAt: new Date() }).where(eq(conversationsTable.sessionId, req.params.sessionId));

    if (conv.ticketId) {
      await db.update(ticketsTable).set({ status: "resolved", updatedAt: new Date() }).where(eq(ticketsTable.id, conv.ticketId));
    }

    res.json({ success: true, farewellMessage: farewell });
  } catch (err) {
    req.log.error({ err }, "Failed to resolve conversation");
    res.status(500).json({ error: "Failed to resolve" });
  }
});

export default router;
