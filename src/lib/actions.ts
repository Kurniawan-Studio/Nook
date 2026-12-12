"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { askAssistant } from "@/lib/assistant";
import { buildMaterialPlan } from "@/lib/material-builder";
import { searchOwnMaterial } from "@/lib/material-search";
import {
  createAdminClient,
  createClient,
  createEphemeralClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import {
  identityMessages,
  isValidPin,
  isValidUsername,
  normalizeUsername,
  usernameToEmail,
} from "@/lib/identity";
import type { UserPreferences, AttemptResult } from "@/lib/types";

export type AuthActionState = {
  error?: string;
  message?: string;
  success?: boolean;
};

type Identity = { username: string; pin: string };

/**
 * Learners identify themselves with a name and a 6-digit PIN. No inbox, no
 * password rules, no "forgot password" email. The name is mapped to an
 * internal address so Supabase can keep managing sessions and RLS.
 */
function readIdentity(formData: FormData): Identity | { error: string } {
  const username = normalizeUsername(String(formData.get("username") ?? ""));
  const pin = String(formData.get("pin") ?? "").trim();

  if (!isValidUsername(username)) return { error: identityMessages.username };
  if (!isValidPin(pin)) return { error: identityMessages.pin };
  return { username, pin };
}

export async function signInAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return { error: "Accounts are not available yet. Please try again soon." };
  }

  const identity = readIdentity(formData);
  if ("error" in identity) return { error: identity.error };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: usernameToEmail(identity.username),
    password: identity.pin,
  });
  if (error) return { error: identityMessages.mismatch };

  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function signUpAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return { error: "Accounts are not available yet. Please try again soon." };
  }

  const identity = readIdentity(formData);
  if ("error" in identity) return { error: identity.error };

  const email = usernameToEmail(identity.username);
  let userId: string | null = null;

  try {
    // The account is confirmed on the spot, so a learner never has to check an
    // inbox to start learning.
    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: identity.pin,
      email_confirm: true,
      user_metadata: { username: identity.username },
    });
    if (error) {
      if (/already|registered|exists|duplicate/i.test(error.message)) {
        return { error: identityMessages.taken };
      }
      return { error: "We couldn't create your account just now. Try again in a moment." };
    }
    userId = data.user.id;
  } catch {
    // Without the server key we fall back to the public signup endpoint.
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password: identity.pin,
      options: { data: { username: identity.username } },
    });
    if (error) {
      if (/already|registered|exists|duplicate/i.test(error.message)) {
        return { error: identityMessages.taken };
      }
      return { error: "We couldn't create your account just now. Try again in a moment." };
    }
    if (!data.session) {
      return { error: "Your account needs a quick confirmation. Ask the administrator to switch it on." };
    }
    userId = data.user?.id ?? null;
  }

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email,
    password: identity.pin,
  });
  if (signInError) return { error: "Your account is ready. Please sign in." };

  if (userId) {
    await supabase.from("user_preferences").upsert(
      {
        user_id: userId,
        display_name: identity.username,
        session_length_minutes: 15,
        difficulty_mode: "adaptive",
        pace: "steady",
        break_every_minutes: 20,
        reduced_motion: false,
        sound_effects: false,
        learning_goal: "Understand what I practise, calmly",
        weekly_days: [1, 2, 4, 6],
      },
      { onConflict: "user_id" },
    );
  }

  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function updatePinAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) return { error: "Accounts are not available yet." };

  const user = await getCurrentUser();
  if (!user) return { error: "Sign in to change your PIN." };

  const currentPin = String(formData.get("currentPin") ?? "").trim();
  const newPin = String(formData.get("newPin") ?? "").trim();
  if (!isValidPin(currentPin) || !isValidPin(newPin)) {
    return { error: identityMessages.pin };
  }
  if (currentPin === newPin) {
    return { error: "Choose a PIN that is different from your current one." };
  }

  try {
    const checker = createEphemeralClient();
    const { error: verifyError } = await checker.auth.signInWithPassword({
      email: user.email ?? "",
      password: currentPin,
    });
    if (verifyError) return { error: "Your current PIN doesn't match." };

    const admin = createAdminClient();
    const { error } = await admin.auth.admin.updateUserById(user.id, { password: newPin });
    if (error) return { error: "We couldn't update your PIN right now." };
  } catch {
    return { error: "Changing your PIN needs the server key configured." };
  }

  revalidatePath("/settings");
  return { success: true, message: "Your new PIN is ready. Use it next time you sign in." };
}

const helpSchema = z.object({
  question: z.string().trim().min(1).max(800),
  topic: z.string().trim().max(120).optional(),
  options: z.array(z.string().trim().max(200)).max(8).optional(),
  fallback: z.string().trim().min(1).max(400),
});

/**
 * A learner can ask for a clearer explanation of the question in front of
 * them. The answer is never sent to the assistant, and every call is checked
 * for a signed-in learner.
 */
export async function askForHelpAction(input: {
  question: string;
  topic?: string;
  options?: string[];
  fallback: string;
}) {
  const parsed = helpSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "We couldn't read that question." };

  const user = await getCurrentUser();
  if (!user) return { success: false, error: "Sign in to ask for help." };

  const reply = await askAssistant({
    question: parsed.data.question,
    topic: parsed.data.topic,
    options: parsed.data.options,
    fallback: parsed.data.fallback,
  });

  return { success: true, text: reply.text, source: reply.source };
}

/** URL-safe, readable identifier for a generated skill. */
function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 48) || "skill";
}

const attemptSchema = z.object({
  challengeId: z.string().min(1),
  skillId: z.string().min(1),
  difficulty: z.number().int().min(1).max(4),
  correct: z.boolean(),
  response: z.union([z.string(), z.array(z.string())]),
  timeSpentSeconds: z.number().int().min(0).max(7200),
  hintsUsed: z.number().int().min(0).max(10),
});

const materialSchema = z.object({
  title: z.string().trim().min(2).max(160),
  body: z.string().trim().min(40).max(20000),
});

/**
 * Turns a saved material into concepts and questions. Runs after the response
 * so the learner is never kept waiting for the model.
 */
async function buildMaterialQuestions(
  supabase: Awaited<ReturnType<typeof createClient>>,
  input: { materialId: string; userId: string; title: string; body: string },
) {
  const markFailed = async (note: string) => {
    await supabase
      .from("learning_materials")
      .update({ status: "failed", note })
      .eq("id", input.materialId)
      .eq("user_id", input.userId);
  };

  try {
    const plan = await buildMaterialPlan({ title: input.title, body: input.body });
    if (!plan) {
      await markFailed("Questions could not be built yet. Try again.");
      return;
    }

    // Start from a clean slate so a retry never doubles the questions.
    const { error: clearError } = await supabase
      .from("material_skills")
      .delete()
      .eq("material_id", input.materialId);
    if (clearError) {
      await markFailed("Questions could not be prepared yet. Try again.");
      return;
    }

    const skillRows = plan.skills.map((skill, index) => ({
      material_id: input.materialId,
      user_id: input.userId,
      slug: `s${index + 1}-${slugify(skill.title)}`,
      title: skill.title,
      summary: skill.summary,
      order_index: index,
    }));

    const { data: insertedSkills, error: skillError } = await supabase
      .from("material_skills")
      .insert(skillRows)
      .select("id, slug, order_index");

    if (skillError || !insertedSkills?.length) {
      await markFailed("Questions could not be prepared yet. Try again.");
      return;
    }

    const challengeRows = plan.skills.flatMap((skill, skillIndex) => {
      const skillRow = insertedSkills.find((row) => row.order_index === skillIndex);
      if (!skillRow) return [];
      return skill.challenges.map((challenge, challengeIndex) => ({
        material_id: input.materialId,
        skill_id: skillRow.id,
        user_id: input.userId,
        challenge_key: `c${skillIndex + 1}-${challengeIndex + 1}`,
        type: challenge.type,
        difficulty: challenge.difficulty,
        prompt: challenge.prompt,
        options: challenge.options ?? null,
        correct_option_id: challenge.correctOptionId ?? null,
        accepted_answers: challenge.acceptedAnswers ?? null,
        correct_order: challenge.correctOrder ?? null,
        explanation: challenge.explanation,
        hint: challenge.hint,
        order_index: challengeIndex,
      }));
    });

    if (challengeRows.length) {
      const { error: challengeError } = await supabase
        .from("material_challenges")
        .insert(challengeRows);
      if (challengeError) {
        await markFailed("Questions could not be saved yet. Try again.");
        return;
      }
    }

    await supabase
      .from("learning_materials")
      .update({ status: "ready", note: null })
      .eq("id", input.materialId)
      .eq("user_id", input.userId);
  } catch {
    await markFailed("Questions could not be built yet. Try again.");
  }
}

/**
 * The learner brings their own material. It is stored first, then turned into
 * skills and questions. Nothing is shared, and nothing is replaced by a
 * template.
 */
export async function createMaterialAction(input: { title: string; body: string }) {
  const parsed = materialSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Add a title and a little more of your material." };
  }

  const user = await getCurrentUser();
  if (!user) return { success: false, error: "Sign in to add your own material." };

  const supabase = await createClient();
  const { data: material, error } = await supabase
    .from("learning_materials")
    .insert({
      user_id: user.id,
      title: parsed.data.title,
      body: parsed.data.body,
      source: "text",
      status: "pending",
    })
    .select("id")
    .single();

  if (error || !material) {
    return { success: false, error: "We couldn't save your material. Try again." };
  }

  // The questions are built after the response, so a slow model never blocks
  // the learner.
  after(() =>
    buildMaterialQuestions(supabase, {
      materialId: material.id,
      userId: user.id,
      title: parsed.data.title,
      body: parsed.data.body,
    }),
  );

  revalidatePath("/dashboard");
  revalidatePath("/learn");
  return { success: true, materialId: material.id, pending: true };
}

/** Builds the questions again for a material that could not be finished. */
export async function rebuildMaterialAction(materialId: string) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: "Sign in to continue." };

  const supabase = await createClient();
  const { data: material } = await supabase
    .from("learning_materials")
    .select("id, title, body, status")
    .eq("id", materialId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!material) return { success: false, error: "We couldn't find that material." };
  if (material.status === "ready") return { success: true };

  after(() =>
    buildMaterialQuestions(supabase, {
      materialId: material.id,
      userId: user.id,
      title: material.title,
      body: material.body,
    }),
  );

  return { success: true, pending: true };
}

const materialEditSchema = z.object({
  title: z.string().trim().min(2).max(160),
  body: z.string().trim().min(40).max(20000),
});

/**
 * Changes a material the learner already added. The old concepts are dropped
 * and the questions are built again from the new text, in the background.
 */
export async function updateMaterialAction(
  materialId: string,
  input: { title: string; body: string },
) {
  const parsed = materialEditSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Add a title and a little more of your material." };
  }

  const user = await getCurrentUser();
  if (!user) return { success: false, error: "Sign in to change your material." };

  const supabase = await createClient();
  const { data: material } = await supabase
    .from("learning_materials")
    .select("id, title, body")
    .eq("id", materialId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!material) return { success: false, error: "We couldn't find that material." };

  const { error: updateError } = await supabase
    .from("learning_materials")
    .update({
      title: parsed.data.title,
      body: parsed.data.body,
      status: "pending",
      note: null,
    })
    .eq("id", material.id)
    .eq("user_id", user.id);

  if (updateError) {
    return { success: false, error: "We couldn't save your changes. Try again." };
  }

  // The old concepts go away with the old text, so nothing stale stays on
  // screen while the new questions are built.
  await supabase.from("material_skills").delete().eq("material_id", material.id);

  after(() =>
    buildMaterialQuestions(supabase, {
      materialId: material.id,
      userId: user.id,
      title: parsed.data.title,
      body: parsed.data.body,
    }),
  );

  revalidatePath("/dashboard");
  revalidatePath("/learn");
  return { success: true, pending: true };
}

/** Removes a material and everything that was built from it. */
export async function deleteMaterialAction(materialId: string) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: "Sign in to continue." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("learning_materials")
    .delete()
    .eq("id", materialId)
    .eq("user_id", user.id);

  if (error) return { success: false, error: "We couldn't delete that material." };

  revalidatePath("/dashboard");
  revalidatePath("/learn");
  revalidatePath("/progress");
  return { success: true };
}

/**
 * Collects everything the learner brought, as plain text they can keep.
 * Only their own rows are read.
 */
export async function exportMyMaterialAction() {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: "Sign in to download your material." };

  const supabase = await createClient();
  const { data } = await supabase
    .from("learning_materials")
    .select("title, body, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true });

  const materials = (data ?? []) as Array<{
    title?: string;
    body?: string;
    created_at?: string;
  }>;

  if (!materials.length) {
    return { success: false, error: "There is no material to download yet." };
  }

  const text = materials
    .map((material) => {
      const date = material.created_at ? material.created_at.slice(0, 10) : "";
      return `${date ? `${date}\n` : ""}# ${material.title ?? "Untitled"}\n\n${material.body ?? ""}`;
    })
    .join("\n\n---\n\n");

  return { success: true, text, count: materials.length };
}

/** Answers a question using only the learner's own material. */
export async function searchMaterialAction(query: string) {  const parsed = z.string().trim().min(2).max(300).safeParse(query);
  if (!parsed.success) {
    return { success: false, error: "Ask a little more than that." };
  }

  const user = await getCurrentUser();
  if (!user) return { success: false, error: "Sign in to search your material." };

  const supabase = await createClient();
  const { data } = await supabase
    .from("learning_materials")
    .select("id, title, body")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(30);

  const materials = (data ?? []).map((row: Record<string, unknown>) => ({
    id: String(row.id),
    title: String(row.title ?? ""),
    body: String(row.body ?? ""),
  }));

  const result = await searchOwnMaterial(parsed.data, materials);

  return {
    success: true,
    answer: result.answer,
    sources: result.sources,
    usedAssistant: result.usedAssistant,
  };
}

const materialSessionSchema = z.object({
  sessionId: z.string().uuid(),
  materialId: z.string().uuid(),
  skillId: z.string().uuid(),
  durationMinutes: z.number().int().min(1).max(180),
  attempts: z.array(attemptSchema).min(1).max(30),
});

/** Saves a finished session on a learner-owned material. */
export async function completeMaterialSessionAction(input: {
  sessionId: string;
  materialId: string;
  skillId: string;
  durationMinutes: number;
  attempts: AttemptResult[];
}) {
  const parsed = materialSessionSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "The session result could not be saved." };
  }

  const user = await getCurrentUser();
  if (!user) return { success: false, error: "Sign in to save your progress." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("complete_material_session", {
    p_session_id: parsed.data.sessionId,
    p_material_id: parsed.data.materialId,
    p_skill_id: parsed.data.skillId,
    p_duration_minutes: parsed.data.durationMinutes,
    p_attempts: parsed.data.attempts,
  });
  if (error) return { success: false, error: error.message };

  revalidatePath("/dashboard");
  revalidatePath("/learn");
  revalidatePath("/progress");
  return { success: true, data };
}

export async function signOutAction() {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/");
}

const preferenceSchema = z.object({
  displayName: z.string().trim().min(2).max(80),
  sessionLength: z.number().int().min(10).max(45),
  difficultyMode: z.enum(["adaptive", "gentle", "challenging"]),
  pace: z.enum(["slow", "steady", "intensive"]),
  breakEvery: z.number().int().min(10).max(30),
  reducedMotion: z.boolean(),
  soundEffects: z.boolean(),
  learningGoal: z.string().trim().max(240),
  // Any subset of weekdays is valid (0 = Sunday … 6 = Saturday). The UI toggles
  // days one by one, so requiring exactly seven entries rejected every save.
  weeklyDays: z
    .array(z.number().int().min(0).max(6))
    .max(7)
    .transform((days) => [...new Set(days)].sort((a, b) => a - b)),
});

export async function savePreferencesAction(preferences: UserPreferences) {
  const parsed = preferenceSchema.safeParse(preferences);
  if (!parsed.success) return { success: false, error: "Invalid preferences." };

  const user = await getCurrentUser();
  if (!user) return { success: true, mode: "local" as const };

  const supabase = await createClient();
  const { error } = await supabase.from("user_preferences").upsert(
    {
      user_id: user.id,
      display_name: parsed.data.displayName,
      session_length_minutes: parsed.data.sessionLength,
      difficulty_mode: parsed.data.difficultyMode,
      pace: parsed.data.pace,
      break_every_minutes: parsed.data.breakEvery,
      reduced_motion: parsed.data.reducedMotion,
      sound_effects: parsed.data.soundEffects,
      learning_goal: parsed.data.learningGoal,
      weekly_days: parsed.data.weeklyDays,
    },
    { onConflict: "user_id" },
  );
  if (error) return { success: false, error: error.message };

  revalidatePath("/settings");
  return { success: true, mode: "supabase" as const };
}

