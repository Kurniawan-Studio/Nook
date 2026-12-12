"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  CalendarRange,
  ChevronDown,
  Compass,
  Home,
  LogOut,
  Settings,
  Sparkles,
  UserRound,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { signOutAction } from "@/lib/actions";
import { useApp } from "@/providers/app-provider";
import { cn, initials } from "@/lib/utils";

const navigation = [
  { href: "/dashboard", label: "Today", icon: Home },
  { href: "/learn", label: "Learn", icon: BookOpen },
  { href: "/progress", label: "Progress", icon: BarChart3 },
  { href: "/plan", label: "My plan", icon: CalendarRange },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { preferences } = useApp();
  // A session takes over the screen: no navigation competes with the question.
  const isSession = pathname.startsWith("/material/") || pathname.startsWith("/session");

  if (isSession) return <>{children}</>;

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[15.5rem] border-r border-line bg-paper/90 px-4 py-5 backdrop-blur-xl lg:flex lg:flex-col">
        <div className="px-2">
          <BrandMark />
        </div>

        <nav className="mt-10 space-y-1" aria-label="Primary navigation">
          {navigation.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all",
                  active
                    ? "bg-mint text-pine-dark shadow-[inset_0_0_0_1px_rgba(23,107,80,0.08)]"
                    : "text-ink-soft hover:bg-mint-soft hover:text-ink",
                )}
              >
                <Icon size={17} strokeWidth={active ? 2.2 : 1.8} />
                <span>{item.label}</span>
                {active && <span className="ml-auto size-1.5 rounded-full bg-pine" />}
              </Link>
            );
          })}
        </nav>

        <div className="mt-8 px-3">
          <p className="text-[0.62rem] font-bold uppercase tracking-[0.14em] text-ink-faint">Learning space</p>
        </div>
        <div className="mt-3 rounded-2xl border border-line bg-[linear-gradient(135deg,#edf5ef,#fbfcf8)] p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-pine-dark">
            <Sparkles size={14} /> A calmer session
          </div>
          <p className="mt-2 text-[0.7rem] leading-5 text-ink-faint">Your plan is ready. You can adjust the pace at any time.</p>
        </div>

        <div className="mt-auto space-y-1">
          <Link
            href="/settings"
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors",
              pathname.startsWith("/settings")
                ? "bg-mint text-pine-dark"
                : "text-ink-soft hover:bg-mint-soft hover:text-ink",
            )}
          >
            <Settings size={17} strokeWidth={1.8} /> Settings
          </Link>
          <form action={signOutAction}>
            <button type="submit" className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-ink-soft transition-colors hover:bg-mint-soft hover:text-ink">
              <LogOut size={17} strokeWidth={1.8} /> Sign out
            </button>
          </form>
          <div className="mt-3 flex items-center gap-3 border-t border-line px-2 pt-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-pine text-xs font-bold text-white">
              {initials(preferences.displayName)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-ink">{preferences.displayName}</p>
              <p className="truncate text-[0.65rem] text-ink-faint">Learning with intention</p>
            </div>
            <ChevronDown size={14} className="text-ink-faint" />
          </div>
        </div>
      </aside>

      <div className="min-w-0 lg:col-start-2">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-canvas/85 px-5 backdrop-blur-xl lg:hidden">
          <BrandMark />
          <Link href="/settings" className="grid size-9 place-items-center rounded-full border border-line bg-paper text-ink-soft" aria-label="Open profile settings">
            <UserRound size={17} />
          </Link>
        </header>
        <main className="min-h-screen pb-24 lg:pb-0">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-paper/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl lg:hidden" aria-label="Mobile navigation">
        {navigation.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link key={item.href} href={item.href} className={cn("flex flex-col items-center gap-1 rounded-xl py-1.5 text-[0.62rem] font-bold", active ? "text-pine" : "text-ink-faint")}>
              <Icon size={18} strokeWidth={active ? 2.3 : 1.8} />
              {item.label}
            </Link>
          );
        })}
        <Link href="/settings" className={cn("flex flex-col items-center gap-1 rounded-xl py-1.5 text-[0.62rem] font-bold", pathname.startsWith("/settings") ? "text-pine" : "text-ink-faint")}>
          <Compass size={18} strokeWidth={1.8} />
          More
        </Link>
      </nav>
    </div>
  );
}
