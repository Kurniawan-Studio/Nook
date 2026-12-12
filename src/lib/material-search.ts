import { isAssistantEnabled } from "@/lib/assistant";

/**
 * Answers one learner's question.
 *
 * When their own material covers the question, the answer comes from there
 * and the source is named. When it does not, the assistant teaches the topic
 * plainly and says so — that answer is the seed of the study material the
 * learner can build from it.
 *
 * Without a key the search still works: it looks for the words in the
 * material and shows the lines that match.
 */

const API_BASE = "https://generativelanguage.googleapis.com/v1beta";
const MODELS = ["gemini-3.5-flash", "gemini-3-flash-preview", "gemini-3.5-flash-lite"];
const MODEL_TIMEOUT_MS = 45_000;

export type SearchableMaterial = {
  id: string;
  title: string;
  body: string;
};

export type MaterialSearchResult = {
  answer: string;
  sources: string[];
  usedAssistant: boolean;
  /** True when the answer came from the learner's own material. */
  fromOwnMaterial: boolean;
};

function buildPrompt(query: string, materials: SearchableMaterial[]) {
  return [
    "You answer one learner's question and teach them what they asked about.",
    "Rules:",
    "- If their material below answers the question, use that material. Name the material you used, like this: Source: <title>.",
    "- If their material does not answer it, or they have no material yet, teach the topic from your own knowledge in plain, accurate, specific words.",
    "- Never invent facts, never guess, and never leave the answer hanging.",
    "- Answer in the same language and the same script as the question. Never switch to English.",
    "- Keep it short: at most six short sentences.",
    "- End with one line that says where the answer came from: either 'Source: <title>' from their material, or 'New: not in your material yet'.",
    "",
    `QUESTION: ${query}`,
    "",
    materials.length ? "THEIR MATERIAL:" : "THEY HAVE NO MATERIAL YET. TEACH THE TOPIC FROM YOUR OWN KNOWLEDGE.",
    ...materials.map(
      (material, index) =>
        `--- MATERIAL ${index + 1}: ${material.title} ---\n${material.body.slice(0, 12000)}`,
    ),
  ].join("\n");
}

async function callModel(model: string, prompt: string) {
  const response = await fetch(`${API_BASE}/models/${model}:generateContent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": process.env.GOOGLE_API_KEY ?? process.env.GEMINI_API_KEY ?? "",
    },
    signal: AbortSignal.timeout(MODEL_TIMEOUT_MS),
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.2, maxOutputTokens: 2048 },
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

/** The words of a question, minus the ones that carry no meaning. */
function keywords(query: string) {
  const stop = new Set([
    "yang", "apa", "apakah", "itu", "ini", "dari", "untuk", "dengan", "pada", "adalah",
    "the", "what", "is", "are", "of", "in", "to", "and", "or", "how", "why", "does", "do",
  ]);
  return query
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length > 2 && !stop.has(word));
}

/**
 * Finds the lines of the learner's material that match the question. This is
 * the honest fallback: it never invents an answer.
 */
function searchByKeyword(query: string, materials: SearchableMaterial[]) {
  const words = keywords(query);
  const hits: Array<{ title: string; line: string }> = [];

  for (const material of materials) {
    const lines = material.body.split(/\n+/).map((line) => line.trim()).filter(Boolean);
    for (const line of lines) {
      const lower = line.toLowerCase();
      if (words.some((word) => lower.includes(word))) {
        hits.push({ title: material.title, line });
      }
    }
  }

  if (!hits.length) {
    return {
      answer:
        "No part of your material matches that question yet. You can still build a study set from it: press the button below and we will write the explanation, the concepts and the questions for you.",
      sources: [] as string[],
      fromOwnMaterial: false,
    };
  }

  const shown = hits.slice(0, 6);
  return {
    answer: shown.map((hit) => `• ${hit.line}`).join("\n"),
    sources: [...new Set(shown.map((hit) => hit.title))],
    fromOwnMaterial: true,
  };
}

export async function searchOwnMaterial(
  query: string,
  materials: SearchableMaterial[],
): Promise<MaterialSearchResult> {
  // With no material of their own, the assistant still teaches the topic. The
  // answer is the seed of the study material the learner can build from it.
  if (!materials.length && !isAssistantEnabled()) {
    return {
      answer:
        "You have not added any material yet. Ask your question anyway: the answer becomes your own study material in one click.",
      sources: [],
      usedAssistant: false,
      fromOwnMaterial: false,
    };
  }

  if (!isAssistantEnabled()) {
    const found = searchByKeyword(query, materials);
    return { ...found, usedAssistant: false };
  }

  const prompt = buildPrompt(query, materials);
  for (const model of MODELS) {
    try {
      const text = await callModel(model, prompt);
      if (!text) continue;

      const sources = [
        ...new Set(
          materials
            .filter((material) => text.includes(material.title))
            .map((material) => material.title),
        ),
      ];

      return {
        answer: text,
        sources,
        usedAssistant: true,
        fromOwnMaterial: sources.length > 0,
      };
    } catch {
      // Try the next model.
    }
  }

  const found = searchByKeyword(query, materials);
  return { ...found, usedAssistant: false };
}
