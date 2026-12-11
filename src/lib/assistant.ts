/**
 * Optional assistant support.
 *
 * When a Google AI key is configured, the app can offer extra help while a
 * learner works: a simpler explanation, a nudge in the right direction, or a
 * fresh example. Without a key the product still works — every hint comes
 * from the question itself.
 */

const GOOGLE_KEY = process.env.GOOGLE_API_KEY ?? process.env.GEMINI_API_KEY;

export function isAssistantEnabled() {
  return Boolean(GOOGLE_KEY);
}

export type AssistantReply = {
  text: string;
  source: "assistant" | "catalogue";
};

/**
 * Asks the assistant for a gentler way to explain the current question.
 * Any failure falls back to the hint that ships with the question.
 */
export async function askAssistant({
  question,
  context,
  fallback,
}: {
  question: string;
  context?: string;
  fallback: string;
}): Promise<AssistantReply> {
  if (!GOOGLE_KEY) return { text: fallback, source: "catalogue" };

  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": GOOGLE_KEY },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: [
                    "You are a calm tutor helping one learner understand a concept.",
                    "Give at most three short sentences that make the idea clearer.",
                    "Never reveal the answer outright.",
                    context ? `Topic: ${context}` : "",
                    `Question: ${question}`,
                  ]
                    .filter(Boolean)
                    .join("\n"),
                },
              ],
            },
          ],
        }),
      },
    );

    if (!response.ok) return { text: fallback, source: "catalogue" };
    const payload = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = payload.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) return { text: fallback, source: "catalogue" };
    return { text, source: "assistant" };
  } catch {
    return { text: fallback, source: "catalogue" };
  }
}
