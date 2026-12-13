import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function formatRelativeDate(value: string) {
  const date = new Date(value);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - date.getTime()) / 86_400_000);

  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(date);
}

export function formatDuration(minutes: number) {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

/**
 * A path inside this app, or the dashboard.
 *
 * Used for every "go here after signing in" link. Anything that is not a plain
 * local path — `//host`, `/\host`, a full URL — is thrown away, so a crafted
 * link can never bounce a learner to another site.
 */
/**
 * Keeps a return path on this site.
 *
 * Browsers drop tabs and line breaks while resolving a URL, so a value like
 * `/\t//elsewhere` looks local when it is checked but becomes a link to
 * another site the moment a browser reads it. Those characters are removed
 * first, then anything that is not a plain local path is ignored.
 */
export function safeLocalPath(value: unknown, fallback = "/dashboard") {
  if (typeof value !== "string") return fallback;
  const path = value.replace(/[\t\r\n]/g, "").trim();
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\")) {
    return fallback;
  }
  return path;
}
