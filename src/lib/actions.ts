"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import type { LearningGoal, SessionResult, UserPreferences } from "@/lib/types";

export type AuthActionState = {
  error?: string;
  message?: string;
  success?: boolean;
};

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Password must contain at least 8 characters."),
});

const signupSchema = loginSchema.extend({
  name: z.string().trim().min(2, "Tell us your name."),
});

export async function signInAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return { error: "Supabase is not configured yet. Use the guided demo instead." };
  }

  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check your sign-in details." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: error.message };

  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function signUpAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return { error: "Supabase is not configured yet. Use the guided demo instead." };
  }

  const parsed = signupSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check your account details." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.name },
      emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/auth/callback`,
    },
  });
  if (error) return { error: error.message };

  return {
    success: true,
    message: "Account created. Check your inbox to confirm your email, then sign in.",
  };
}

export async function resetPasswordAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return { error: "Supabase is not configured yet." };
  }

  const email = String(formData.get("email") ?? "").trim();
  if (!z.string().email().safeParse(email).success) {
    return { error: "Enter a valid email address." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/auth/callback?next=/settings`,
  });
  if (error) return { error: error.message };

  return { success: true, message: "Check your inbox for a safe password-reset link." };
}

export async function updatePasswordAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) return { error: "Supabase is not configured yet." };
  const password = String(formData.get("password") ?? "");
  const parsed = z
    .string()
    .min(8, "Use at least 8 characters.")
    .regex(/[A-Za-z]/, "Include at least one letter.")
    .safeParse(password);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Choose a stronger password." };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) return { error: error.message };

  return { success: true, message: "Your password has been updated safely." };
}

export async function signOutAction() {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  const cookieStore = await cookies();
  cookieStore.delete("nook_demo");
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
  reminders: z.boolean(),
  reminderTime: z.string().regex(/^\d{2}:\d{2}$/),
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
      reminders_enabled: parsed.data.reminders,
      reminder_time: parsed.data.reminderTime,
      learning_goal: parsed.data.learningGoal,
      weekly_days: parsed.data.weeklyDays,
    },
    { onConflict: "user_id" },
  );
  if (error) return { success: false, error: error.message };

  revalidatePath("/settings");
  return { success: true, mode: "supabase" as const };
}

const goalSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(2).max(100),
  target: z.number().int().min(1).max(1000),
  current: z.number().int().min(0).max(1000),
  unit: z.enum(["minutes", "skills", "sessions"]),
  cadence: z.enum(["daily", "weekdays", "weekly", "flexible"]),
  completed: z.boolean(),
});

export async function saveGoalAction(goal: LearningGoal) {
  const parsed = goalSchema.safeParse(goal);
  if (!parsed.success) return { success: false, error: "Invalid goal." };

  const user = await getCurrentUser();
  if (!user) return { success: true, mode: "local" as const };

  const supabase = await createClient();
  const { error } = await supabase.from("learning_goals").upsert(
    {
      id: parsed.data.id,
      user_id: user.id,
      title: parsed.data.title,
      target_value: parsed.data.target,
      current_value: parsed.data.current,
      unit: parsed.data.unit,
      cadence: parsed.data.cadence,
      completed: parsed.data.completed,
    },
    { onConflict: "id" },
  );
  if (error) return { success: false, error: error.message };

  revalidatePath("/plan");
  return { success: true, mode: "supabase" as const };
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

const sessionResultSchema = z.object({
  sessionId: z.string().uuid(),
  pathId: z.string().min(1),
  skillId: z.string().min(1),
  durationMinutes: z.number().int().min(1).max(180),
  attempts: z.array(attemptSchema).min(1).max(30),
  reflection: z.string().max(1200).optional(),
  mood: z.enum(["easy", "right", "stretched"]).optional(),
});

export async function completeSessionAction(result: SessionResult) {
  const parsed = sessionResultSchema.safeParse(result);
  if (!parsed.success) {
    return { success: false, error: "The session result could not be saved." };
  }

  const user = await getCurrentUser();
  if (!user) return { success: true, mode: "local" as const };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("complete_learning_session", {
    p_session_id: parsed.data.sessionId,
    p_path_slug: parsed.data.pathId,
    p_skill_slug: parsed.data.skillId,
    p_duration_minutes: parsed.data.durationMinutes,
    p_attempts: parsed.data.attempts,
  });
  if (error) return { success: false, error: error.message };

  revalidatePath("/dashboard");
  revalidatePath("/progress");
  return { success: true, mode: "supabase" as const, data };
}
