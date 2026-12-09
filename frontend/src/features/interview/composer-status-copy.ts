import type { InterviewLocale } from "@/types/interview";

/** Notes around the composer: a restored draft, no connection. */
export type ComposerStatusCopy = {
  draftRestored: string;
  discard: string;
  discardLabel: string;
  offlineBanner: string;
  offlineHint: string;
};

const copy: Record<InterviewLocale, ComposerStatusCopy> = {
  en: {
    draftRestored: "Draft restored",
    discard: "Discard",
    discardLabel: "Discard the restored draft",
    offlineBanner: "You're offline. Your draft is saved.",
    offlineHint: "Offline · you can send once you're back",
  },
  pt: {
    draftRestored: "Rascunho restaurado",
    discard: "Descartar",
    discardLabel: "Descartar o rascunho restaurado",
    offlineBanner: "Você está sem conexão. Seu rascunho está salvo.",
    offlineHint: "Sem conexão · você poderá enviar quando voltar",
  },
};

export function getComposerStatusCopy(
  locale: InterviewLocale,
): ComposerStatusCopy {
  return copy[locale] ?? copy.en;
}
