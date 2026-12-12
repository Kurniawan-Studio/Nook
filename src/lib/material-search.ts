import { isAssistantEnabled } from "@/lib/assistant";

/**
 * Search inside the learner's own material.
 *
 * The answer is grounded in the material the learner brought: nothing else is
 * sent to the model and nothing else can come back. When the assistant is not
 * available, the search still works: it looks for the words in the material
 * and shows the lines that match.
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
};

function buildPrompt(query: string, materials: SearchableMaterial[]) {
  return [
    "You answer one learner's question using only their own material.",
    "Rules:",
    "- Use only the material below. Never add outside facts and never guess.",
    "- If the material does not contain the answer, say so in one plain sentence and point to what it does contain.",
    "- Answer in the same language and the same script as the question.",
    "- Keep it short: at most six short sentences.",
    "- Finish with the material you used, like this: Source: <title>",
    "",
    `QUESTION: ${query}`,
    "",
    "MATERIAL:",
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
        "No part of your material matches that question yet. Try a different word, or add the missing part to your material.",
      sources: [] as string[],
    };
  }

  const shown = hits.slice(0, 6);
  return {
    answer: shown.map((hit) => `• ${hit.line}`).join("\n"),
    sources: [...new Set(shown.map((hit) => hit.title))],
  };
}

export async function searchOwnMaterial(
  query: string,
  materials: SearchableMaterial[],
): Promise<MaterialSearchResult> {
  if (!materials.length) {
    return {
      answer: "You have not added any material yet. Add it first, then ask anything about it.",
      sources: [],
      usedAssistant: false,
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

      return { answer: text, sources, usedAssistant: true };
    } catch {
      // Try the next model.
    }
  }

  const found = searchByKeyword(query, materials);
  return { ...found, usedAssistant: false };
}
