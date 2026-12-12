import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/learn",
  "/progress",
  "/settings",
  "/material",
];

const AUTH_PAGES = ["/login"];

/**
 * A dropped connection must never sign a learner out. Only a real answer from
 * the auth service counts as "there is no session here".
 */
function isTransient(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { name?: string; status?: number; message?: string };
  if (candidate.name === "AuthRetryableFetchError") return true;
  if (typeof candidate.status === "number" && candidate.status >= 500) return true;
  return /fetch failed|network|timed?\s*out|econnreset|etimedout/i.test(
    candidate.message ?? "",
  );
}

/** Carries any session refresh onto a redirect instead of dropping it. */
function withSessionCookies(target: NextResponse, source: NextResponse) {
  for (const cookie of source.cookies.getAll()) {
    target.cookies.set(cookie);
  }
  return target;
}

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let response = NextResponse.next({ request });

  if (url && key) {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    });

    let user: { id: string } | null = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const result = await supabase.auth.getUser();
      user = result.data.user;
      if (user || !isTransient(result.error)) break;
    }

    const path = request.nextUrl.pathname;
    const isProtected = PROTECTED_PREFIXES.some(
      (prefix) => path === prefix || path.startsWith(`${prefix}/`),
    );

    if (!user && isProtected) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", path);
      return withSessionCookies(NextResponse.redirect(loginUrl), response);
    }

    if (user && AUTH_PAGES.includes(path)) {
      return withSessionCookies(
        NextResponse.redirect(new URL("/dashboard", request.url)),
        response,
      );
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon\\.ico|auth|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js)$).*)",
  ],
};
