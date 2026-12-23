export type ProviderId = "groq" | "gemini";
export type ChatRole = "system" | "user" | "assistant";
export interface ChatMessage { role: ChatRole; content: string }
export interface ProviderResult { provider: ProviderId; model: string; text: string }
export type Environment = Record<string, string | undefined>;
type Fetcher = typeof fetch;

class ProviderRequestError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "ProviderRequestError";
  }
}

function providerOrder(env: Environment): ProviderId[] {
  const primary = env.AI_PRIMARY_PROVIDER === "gemini" ? "gemini" : "groq";
  const fallback = env.AI_FALLBACK_PROVIDER === "groq" ? "groq" : "gemini";
  return primary === fallback ? [primary] : [primary, fallback];
}

function isRetryable(error: unknown): boolean {
  if (!(error instanceof ProviderRequestError)) return true;
  if (error.status === 400 || error.status === 404) return false;
  return error.status === 401 || error.status === 403 || error.status === 408 ||
    error.status === 409 || error.status === 425 || error.status === 429 ||
    (error.status !== undefined && error.status >= 500);
}

function providerConfig(provider: ProviderId, env: Environment) {
  if (provider === "groq") {
    if (env.GROQ_FREE_TIER_CONFIRMED !== "true") return null;
    const apiKey = env.GROQ_API_KEY?.trim();
    return apiKey ? {
      apiKey,
      model: env.GROQ_MODEL?.trim() || "openai/gpt-oss-20b",
      baseUrl: (env.GROQ_BASE_URL || "https://api.groq.com/openai/v1").replace(/\/$/, ""),
    } : null;
  }
  if (env.GEMINI_FREE_TIER_CONFIRMED !== "true") return null;
  const apiKey = env.GEMINI_API_KEY?.trim();
  return apiKey ? {
    apiKey,
    model: env.GEMINI_MODEL?.trim() || "gemini-3.8-flash",
    baseUrl: (env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com/v1beta").replace(/\/$/, ""),
  } : null;
}

async function readError(response: Response): Promise<string> {
  try {
    const body = await response.json() as { error?: { message?: string } };
    return body.error?.message || `Provider returned HTTP ${response.status}`;
  } catch {
    return `Provider returned HTTP ${response.status}`;
  }
}

async function requestGroq(
  messages: ChatMessage[],
  system: string,
  env: Environment,
  fetcher: Fetcher,
): Promise<ProviderResult> {
  const config = providerConfig("groq", env);
  if (!config) throw new ProviderRequestError("Groq is not configured.");
  const response = await fetcher(`${config.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: config.model,
      messages: [{ role: "system", content: system }, ...messages],
      temperature: 0.35,
      max_tokens: 1400,
    }),
    signal: AbortSignal.timeout(45_000),
  });
  if (!response.ok) throw new ProviderRequestError(await readError(response), response.status);
  const data = await response.json() as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new ProviderRequestError("Groq returned an empty response.");
  return { provider: "groq", model: config.model, text };
}

async function requestGemini(
  messages: ChatMessage[],
  system: string,
  env: Environment,
  fetcher: Fetcher,
): Promise<ProviderResult> {
  const config = providerConfig("gemini", env);
  if (!config) throw new ProviderRequestError("Gemini is not configured.");
  const contents = messages
    .filter((message) => message.role !== "system")
    .map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content }],
    }));
  const response = await fetcher(
    `${config.baseUrl}/models/${encodeURIComponent(config.model)}:generateContent`,
    {
      method: "POST",
      headers: {
        "x-goog-api-key": config.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: { temperature: 0.35, maxOutputTokens: 1400 },
      }),
      signal: AbortSignal.timeout(45_000),
    },
  );
  if (!response.ok) throw new ProviderRequestError(await readError(response), response.status);
  const data = await response.json() as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || "")
    .join("")
    .trim();
  if (!text) throw new ProviderRequestError("Gemini returned an empty response.");
  return { provider: "gemini", model: config.model, text };
}

export function configuredProviders(env: Environment = process.env): ProviderId[] {
  return (["groq", "gemini"] as const).filter((provider) => Boolean(providerConfig(provider, env)));
}

export async function generateWithProviders(
  messages: ChatMessage[],
  system: string,
  env: Environment = process.env,
  fetcher: Fetcher = fetch,
): Promise<ProviderResult> {
  const configured = providerOrder(env).filter((provider) => providerConfig(provider, env));
  if (!configured.length) {
    throw new ProviderRequestError("No AI provider is configured. Add GROQ_API_KEY or GEMINI_API_KEY.");
  }

  let lastError: unknown;
  for (const provider of configured) {
    try {
      return provider === "groq"
        ? await requestGroq(messages, system, env, fetcher)
        : await requestGemini(messages, system, env, fetcher);
    } catch (error) {
      lastError = error;
      if (!isRetryable(error)) break;
    }
  }
  if (lastError instanceof Error) throw lastError;
  throw new ProviderRequestError("All configured AI providers are unavailable.");
}
