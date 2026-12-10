"use client";

import { useEffect } from "react";
import { RefreshCcw } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="grid min-h-screen place-content-center bg-canvas px-6 text-center">
      <div className="mx-auto"><BrandMark /></div>
      <h1 className="mt-10 font-display text-4xl font-medium">Let’s try that again.</h1>
      <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-ink-soft">
        A small interruption happened. Your learning progress is safe—simply reload this view.
      </p>
      <button type="button" onClick={reset} className="button-primary mx-auto mt-7">
        <RefreshCcw size={16} /> Reload safely
      </button>
    </main>
  );
}
