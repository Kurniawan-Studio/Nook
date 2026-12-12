import { z } from "zod";
import { isAssistantEnabled } from "@/lib/assistant";

/**
 * Turns a learner's own material into a short study path: a few skills and
 * questions that can only be answered from that material.
 *
 * The learner is never handed a generic template. If no key is configured,
 * the material is still stored and the learner is told to come back later.
 */

const API_BASE = "https://generativelanguage.googleapis.com/v1beta";
const MODELS = ["gemini-3.5-flash", "gemini-3-flash-preview", "gemini-3.5-flash-lite"];
const MODEL_TIMEOUT_MS = 70_000;

const optionSchema = z.object({
  id: z.string().min(1).max(40),
  label: z.string().min(1).max(300),
  detail: z.string().max(300).optional(),
});

const challengeSchema = z.object({
  type: z.enum(["multiple-choice", "true-false", "ordering", "short-answer"]),
  difficulty: z.number().int().min(1).max(4),
  prompt: z.string().min(1).max(1200),
  options: z.array(optionSchema).max(8).optional(),
  correctOptionId: z.string().max(40).optional(),
  correctOrder: z.array(z.string().max(40)).max(8).optional(),
  acceptedAnswers: z.array(z.string().max(120)).max(6).optional(),
  explanation: z.string().max(1200).default(""),
  hint: z.string().max(600).default(""),
});

const skillSchema = z.object({
  title: z.string().min(1).max(200),
  summary: z.string().max(600).default(""),
  challenges: z.array(challengeSchema).min(1).max(8),
});

const materialPlanSchema = z.object({
  skills: z.array(skillSchema).min(1).max(6),
});

export type MaterialPlan = z.infer<typeof materialPlanSchema>;

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    skills: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING" },
          summary: { type: "STRING" },
          challenges: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                type: {
                  type: "STRING",
                  enum: ["multiple-choice", "true-false", "ordering", "short-answer"],
                },
                difficulty: { type: "INTEGER" },
                prompt: { type: "STRING" },
                options: {
                  type: "ARRAY",
                  items: {
                    type: "OBJECT",
                    properties: {
                      id: { type: "STRING" },
                      label: { type: "STRING" },
                      detail: { type: "STRING" },
                    },
                    required: ["id", "label"],
                  },
                },
                correctOptionId: { type: "STRING" },
                correctOrder: { type: "ARRAY", items: { type: "STRING" } },
                acceptedAnswers: { type: "ARRAY", items: { type: "STRING" } },
                explanation: { type: "STRING" },
                hint: { type: "STRING" },
              },
              required: ["type", "difficulty", "prompt", "explanation", "hint"],
            },
          },
        },
        required: ["title", "summary", "challenges"],
      },
    },
  },
  required: ["skills"],
};

function buildPrompt(title: string, body: string) {
  return [
    "You turn one learner's own material into a focused study path.",
    "Rules:",
    "- Use only the material below. Never add outside facts.",
    "- The material may be written in any language and any script. Never refuse, never translate it, and never switch to English.",
    "- Detect the language of the material and write every title, summary, question, explanation and hint in that same language and the same script.",
    "- If the material mixes languages, use the dominant one for the questions.",
    "- Keep the learner's own wording for key terms. Never mix languages inside one question.",
    "- Short, clear sentences work in every language. Use them.",
    "- Make 2 to 4 skills. Give each skill 2 to 3 questions.",
    "- Question types:",
    "  multiple-choice: 3 or 4 options with id/label/detail plus correctOptionId.",
    "  true-false: exactly 2 options with id 'true' and id 'false', plus correctOptionId.",
    "  ordering: 3 or 4 options plus correctOrder listing every option id in order.",
    "  short-answer: no options, plus acceptedAnswers with the accepted wording.",
    "- Option ids are internal markers only: use short ASCII ids such as a, b, c. All visible text stays in the material's language.",
    "- Difficulty is 1 (recall) to 4 (transfer to a new case).",
    "- Explanation says why the answer is right. Hint nudges without giving the answer away.",
    `- Suggested title: ${title}`,
    "",
    "MATERIAL:",
    body,
  ].join("\n");
}

async function callModel(model: string, prompt: string) {
  const response = await fetch(`${API_BASE}/models/${model}:generateContent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": process.env.GOOGLE_API_KEY ?? process.env.GEMINI_API_KEY ?? "",
    },
    // A model that stops answering must not hold the learner waiting.
    signal: AbortSignal.timeout(MODEL_TIMEOUT_MS),
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 8192,
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
      },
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
  if (!text) return null;

  try {
    return materialPlanSchema.parse(JSON.parse(text));
  } catch {
    return null;
  }
}

/**
 * A question is only usable when its answer can actually be checked. Anything
 * that does not line up is dropped rather than shown to the learner.
 */
function isUsable(challenge: MaterialPlan["skills"][number]["challenges"][number]) {
  if (challenge.type === "multiple-choice") {
    const options = challenge.options ?? [];
    if (options.length < 2) return false;
    if (!challenge.correctOptionId) return false;
    return options.some((option) => option.id === challenge.correctOptionId);
  }

  if (challenge.type === "true-false") {
    const options = challenge.options ?? [];
    const ids = options.map((option) => option.id);
    if (!ids.includes("true") || !ids.includes("false")) return false;
    return challenge.correctOptionId === "true" || challenge.correctOptionId === "false";
  }

  if (challenge.type === "ordering") {
    const options = challenge.options ?? [];
    const order = challenge.correctOrder ?? [];
    if (options.length < 2 || order.length !== options.length) return false;
    const ids = new Set(options.map((option) => option.id));
    return order.every((id) => ids.has(id));
  }

  return (challenge.acceptedAnswers ?? []).length > 0;
}

/**
 * Builds the study path for a piece of material. Returns null when the
 * assistant is unavailable or the material cannot be turned into questions.
 */
export async function buildMaterialPlan({
  title,
  body,
}: {
  title: string;
  body: string;
}): Promise<MaterialPlan | null> {
  if (!isAssistantEnabled()) return null;

  const prompt = buildPrompt(title, body);
  for (const model of MODELS) {
    try {
      const plan = await callModel(model, prompt);
      if (!plan) continue;

      const skills = plan.skills
        .map((skill) => ({
          ...skill,
          challenges: skill.challenges.filter(isUsable),
        }))
        .filter((skill) => skill.challenges.length > 0);

      if (skills.length) return { skills };
    } catch {
      // Try the next model.
    }
  }
  return null;
}
