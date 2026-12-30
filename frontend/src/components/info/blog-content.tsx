"use client";

import { ArrowUpRight, Linkedin } from "lucide-react";

import { ComingSoonBadge } from "@/components/coming-soon-badge";
import { FOUNDER } from "@/components/info/founder";
import { InfoHero } from "@/components/info/info-hero";
import { SocialCards } from "@/components/info/social-cards";
import { useSiteLocale } from "@/features/site-locale/site-locale-provider";

const COPY = {
  en: {
    eyebrow: "Blog",
    title: "Interview notes are on the way.",
    intro:
      "We’re writing about system design, behavioral rounds and how to practice out loud. Until the first posts are up, follow Borderless Coding for tips and updates.",
    cta: "Follow →",
    founderEyebrow: "Who builds Hone",
    founderRole: "Founder & Engineer · Hone",
    founderText:
      "I created Hone and build it every day. Feedback, ideas or a bug you found? Message me on LinkedIn.",
    founderCta: "Talk to Pablo on LinkedIn",
  },
  pt: {
    eyebrow: "Blog",
    title: "Conteúdo sobre entrevistas a caminho.",
    intro:
      "Estamos escrevendo sobre system design, entrevistas comportamentais e como treinar em voz alta. Até os primeiros posts saírem, siga a Borderless Coding para dicas e novidades.",
    cta: "Seguir →",
    founderEyebrow: "Quem faz o Hone",
    founderRole: "Founder & Engineer · Hone",
    founderText:
      "Criei o Hone e desenvolvo o produto todo dia. Tem feedback, ideia ou achou um bug? Me chama no LinkedIn.",
    founderCta: "Falar com o Pablo no LinkedIn",
  },
} as const;

export default function BlogContent() {
  const { locale } = useSiteLocale();
  const copy = COPY[locale === "pt" ? "pt" : "en"];

  return (
    <>
      <InfoHero eyebrow={copy.eyebrow} title={copy.title} intro={copy.intro}>
        <div className="mt-6 flex justify-center">
          <ComingSoonBadge />
        </div>
      </InfoHero>
      <section className="px-6 pb-[var(--section-gap)] md:px-10">
        <SocialCards cta={copy.cta} />
        <aside
          aria-labelledby="blog-founder-name"
          className="landing-artifact mx-auto mt-5 max-w-[760px] !p-6 md:!p-8"
        >
          <p className="manrope text-xs font-semibold tracking-wide text-jade-deep uppercase">
            {copy.founderEyebrow}
          </p>
          <p
            id="blog-founder-name"
            className="instrument-serif mt-3 text-3xl leading-tight text-ink-black"
          >
            {FOUNDER.name}
          </p>
          <p className="manrope mt-1 text-[15px] text-slate-gray">
            {copy.founderRole}
          </p>
          <p className="manrope mt-4 max-w-[56ch] text-[15px] leading-relaxed text-ink-black">
            {copy.founderText}
          </p>
          <a
            href={FOUNDER.linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="manrope mt-5 inline-flex min-h-11 items-center gap-2 rounded-full border border-border-hairline px-4 text-sm font-medium text-jade-deep transition-colors hover:border-jade hover:text-ink-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
          >
            <Linkedin className="h-4 w-4" aria-hidden />
            {copy.founderCta}
            <ArrowUpRight className="h-4 w-4" aria-hidden />
          </a>
        </aside>
      </section>
    </>
  );
}
