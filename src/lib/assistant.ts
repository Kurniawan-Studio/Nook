/**
 * Optional in-session assistant.
 *
 * The learner can ask for a clearer explanation of the question in front of
 * them. The assistant never receives the answer, so it cannot spoil the
 * exercise. Without a key the product still works: the hint that ships with
 * the question is used instead.
 *
 * Server-side only. The key must never reach the browser.
 */

const GOOGLE_KEY = process.env.GOOGLE_API_KEY ?? process.env.GEMINI_API_KEY;

const API_BASE = "https://generativelanguage.googleapis.com/v1beta";
const MODELS = ["gemini-3.5-flash", "gemini-3-flash-preview", "gemini-3.5-flash-lite"];

export function isAssistantEnabled() {
  return Boolean(GOOGLE_KEY);
}

export type AssistantReply = {
  text: string;
  source: "assistant" | "catalogue";
};

function buildPrompt({
  question,
  topic,
  options,
}: {
  question: string;
  topic?: string;
  options?: string[];
}) {
  return [
    "You are a calm, patient tutor helping one person understand a concept.",
    "Rules:",
    "- Two or three short sentences, no more.",
    "- Start with the explanation itself. No greeting, no 'sure', no restating the question, no closing encouragement.",
    "- Answer in the same language and the same script as the question.",
    "- Never switch to English or to any other language.",
    "- Never name or imply which option is correct.",
    "- Explain the idea behind the question, not the answer itself.",
    "- Plain words, no markdown, no lists.",
    topic ? `Topic: ${topic}` : "",
    `Question: ${question}`,
    options?.length ? `Answer choices (do not pick one): ${options.join(" | ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

async function callModel(model: string, prompt: string) {
  const response = await fetch(`${API_BASE}/models/${model}:generateContent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": GOOGLE_KEY ?? "",
    },
    // A model that stops answering must not hold the learner waiting.
    signal: AbortSignal.timeout(30_000),
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      // The budget has to cover the model's own reasoning, otherwise the
      // answer arrives cut in half.
      generationConfig: { temperature: 0.4, maxOutputTokens: 500 },
    }),
  });

  if (!response.ok) return null;
  const payload = (await response.json()) as {
    candidates?: Array<{
      finishReason?: string;
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  const candidate = payload.candidates?.[0];
  if (!candidate || candidate.finishReason === "MAX_TOKENS") return null;
  const text = candidate.content?.parts?.[0]?.text?.trim();
  return text ? text : null;
}

/**
 * Asks for a gentler way to explain the current question.
 * Any failure falls back to the hint that belongs to the question.
 */
export async function askAssistant({
  question,
  topic,
  options,
  fallback,
}: {
  question: string;
  topic?: string;
  options?: string[];
  fallback: string;
}): Promise<AssistantReply> {
  if (!GOOGLE_KEY) return { text: fallback, source: "catalogue" };

  const prompt = buildPrompt({ question, topic, options });

  for (const model of MODELS) {
    try {
      const text = await callModel(model, prompt);
      if (text) return { text, source: "assistant" };
    } catch {
      // Try the next model; the built-in hint is the final fallback.
    }
  }

  return { text: fallback, source: "catalogue" };
}
