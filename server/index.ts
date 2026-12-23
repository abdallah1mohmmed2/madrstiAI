import "dotenv/config";
import express from "express";
import cors from "cors";
import { z } from "zod";
import { agents, selectAgent } from "./agents.js";
import { redactForLog, requiresApproval } from "./policy.js";

const app = express();
app.use(cors({ origin: process.env.NODE_ENV === "production" ? false : true }));
app.use(express.json({ limit: "32kb" }));

const PORT = Number(process.env.PORT || 8787);
const OLLAMA_URL = (process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434").replace(/\/$/, "");
const MODEL = process.env.OLLAMA_MODEL || "qwen2.5:3b";

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "madrsti-ai", model: MODEL, provider: "ollama-local" });
});

app.get("/api/agents", (_req, res) => res.json({ agents }));

const chatSchema = z.object({
  message: z.string().trim().min(1).max(6000),
  history: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().max(6000),
  })).max(12).optional().default([]),
});

app.post("/api/chat", async (req, res) => {
  const parsed = chatSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "الطلب غير صالح." });

  const { message, history } = parsed.data;
  const agent = selectAgent(message);
  const approvalRequired = requiresApproval(message);

  if (approvalRequired) {
    return res.json({
      agent: agent.name,
      approvalRequired: true,
      reply: "هذا الطلب قد يغيّر بيانات أو يرسل معلومات أو يعتمد إجراءً. أوقف التنفيذ لحين ربط صلاحيات المدرسة وإضافة شاشة موافقة موثقة. لم يتم تنفيذ أي تغيير.",
    });
  }

  const system = [
    "أنت مساعد مدرسي عربي داخل نظام إدارة مدرسة.",
    "أجب بالعربية الواضحة وباختصار مفيد، واستخدم القوائم عند الحاجة.",
    `دورك الحالي: ${agent.name}. ${agent.description}`,
    "لا تدّعِ الاطلاع على سجلات أو بيانات مدرسة غير موصولة.",
    "لا تخترع أسماء طلاب أو درجات أو حضور أو أرصدة. اطلب ربط مصدر البيانات عند الحاجة.",
    "لا تنفذ عمليات كتابة أو حذف أو إرسال. أنت في وضع القراءة والإرشاد فقط.",
    "إذا كان السؤال متعلقاً بسياسة المدرسة أو بياناتها، وضّح أنك تحتاج مصدرها المعتمد.",
  ].join("\n");

  try {
    const response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        stream: false,
        messages: [
          { role: "system", content: system },
          ...history.slice(-10),
          { role: "user", content: message },
        ],
      }),
      signal: AbortSignal.timeout(90_000),
    });
    if (!response.ok) throw new Error(`Ollama HTTP ${response.status}`);
    const data = await response.json() as { message?: { content?: string } };
    const reply = data.message?.content?.trim();
    if (!reply) throw new Error("Empty model response");
    console.info("chat", { agent: agent.id, prompt: redactForLog(message) });
    res.json({ agent: agent.name, approvalRequired: false, reply });
  } catch (error) {
    console.error("Local model unavailable:", error instanceof Error ? error.message : "unknown");
    res.status(503).json({
      error: "تعذر الاتصال بالنموذج المحلي. تأكد من تشغيل Ollama وتنزيل النموذج المحدد في ملف البيئة.",
      hint: "ollama serve && ollama pull qwen2.5:3b",
    });
  }
});

app.listen(PORT, "127.0.0.1", () => {
  console.info(`Madrsti AI API listening on http://127.0.0.1:${PORT}`);
});
