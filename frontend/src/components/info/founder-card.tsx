"use client";

import { ArrowUpRight, Linkedin } from "lucide-react";

import { FOUNDER } from "@/components/info/founder";
import { useSiteLocale } from "@/features/site-locale/site-locale-provider";
import { cn } from "@/lib/utils";

const COPY = {
  en: {
    eyebrow: "Who builds Hone",
    role: "Founder & Engineer · Hone",
    text: "I created Hone and build it every day. Feedback, ideas or a bug you found? Message me on LinkedIn.",
    cta: "Talk to Pablo on LinkedIn",
  },
  pt: {
    eyebrow: "Quem faz o Hone",
    role: "Founder & Engineer · Hone",
    text: "Criei o Hone e desenvolvo o produto todo dia. Tem feedback, ideia ou achou um bug? Me chama no LinkedIn.",
    cta: "Falar com o Pablo no LinkedIn",
  },
} as const;

/** The founder with a LinkedIn contact, used on the blog and contact pages. */
export function FounderCard({ className }: { className?: string }) {
  const { locale } = useSiteLocale();
  const copy = COPY[locale === "pt" ? "pt" : "en"];

  return (
    <aside
      aria-label={FOUNDER.name}
      className={cn(
        "landing-artifact mx-auto max-w-[760px] !p-6 md:!p-8",
        className,
      )}
    >
      <p className="manrope text-xs font-semibold tracking-wide text-jade-deep uppercase">
        {copy.eyebrow}
      </p>
      <p className="instrument-serif mt-3 text-3xl leading-tight text-ink-black">
        {FOUNDER.name}
      </p>
      <p className="manrope mt-1 text-[15px] text-slate-gray">{copy.role}</p>
      <p className="manrope mt-4 max-w-[56ch] text-[15px] leading-relaxed text-ink-black">
        {copy.text}
      </p>
      <a
        href={FOUNDER.linkedinUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="manrope mt-5 inline-flex min-h-11 items-center gap-2 rounded-full border border-border-hairline px-4 text-sm font-medium text-jade-deep transition-colors hover:border-jade hover:text-ink-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
      >
        <Linkedin className="h-4 w-4" aria-hidden />
        {copy.cta}
        <ArrowUpRight className="h-4 w-4" aria-hidden />
      </a>
    </aside>
  );
}
