import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-content-center bg-canvas px-6 text-center">
      <div className="mx-auto">
        <BrandMark />
      </div>
      <span className="mx-auto mt-12 grid size-14 place-items-center rounded-2xl bg-mint text-pine">
        <Compass size={24} strokeWidth={1.8} />
      </span>
      <p className="eyebrow mt-7">A quiet detour</p>
      <h1 className="mt-3 font-display text-5xl font-medium">This path isn’t here.</h1>
      <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-ink-soft">
        Nothing was lost. Return to your learning space and choose the next clear step.
      </p>
      <Link href="/dashboard" className="button-primary mx-auto mt-7">
        <ArrowLeft size={16} /> Back to my space
      </Link>
    </main>
  );
}
