import assert from "node:assert/strict";
import { test } from "node:test";
import { configuredProviders, generateWithProviders } from "./providers.js";

test("uses Gemini when the primary Groq provider is rate limited", async () => {
  const calls: string[] = [];
  const fakeFetch = (async (input: string | URL | Request) => {
    const url = String(input);
    calls.push(url);
    if (url.includes("api.groq.com")) {
      return new Response(JSON.stringify({ error: { message: "rate limited" } }), { status: 429 });
    }
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: "تم الرد من المزود الاحتياطي" }] } }],
    }), { status: 200 });
  }) as typeof fetch;

  const result = await generateWithProviders(
    [{ role: "user", content: "اختبار" }],
    "أجب بالعربية",
    {
      AI_PRIMARY_PROVIDER: "groq",
      AI_FALLBACK_PROVIDER: "gemini",
      GROQ_API_KEY: "test-groq-key",
      GROQ_FREE_TIER_CONFIRMED: "true",
      GEMINI_API_KEY: "test-gemini-key",
      GEMINI_FREE_TIER_CONFIRMED: "true",
    },
    fakeFetch,
  );

  assert.equal(result.provider, "gemini");
  assert.equal(result.text, "تم الرد من المزود الاحتياطي");
  assert.equal(calls.length, 2);
});

test("does not call any provider when no API key is configured", async () => {
  await assert.rejects(
    () => generateWithProviders(
      [{ role: "user", content: "اختبار" }],
      "أجب بالعربية",
      {},
    ),
    /No AI provider is configured/,
  );
});

test("does not enable providers until their free tier is explicitly confirmed", () => {
  assert.deepEqual(configuredProviders({
    GROQ_API_KEY: "groq-key",
    GEMINI_API_KEY: "gemini-key",
  }), []);
});
