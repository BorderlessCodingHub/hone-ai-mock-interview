import type { InterviewLocale } from "@/types/interview";

/** Notes around the composer: a restored draft. */
export type ComposerStatusCopy = {
  draftRestored: string;
  discard: string;
  discardLabel: string;
};

const copy: Record<InterviewLocale, ComposerStatusCopy> = {
  en: {
    draftRestored: "Draft restored",
    discard: "Discard",
    discardLabel: "Discard the restored draft",
  },
  pt: {
    draftRestored: "Rascunho restaurado",
    discard: "Descartar",
    discardLabel: "Descartar o rascunho restaurado",
  },
};

export function getComposerStatusCopy(
  locale: InterviewLocale,
): ComposerStatusCopy {
  return copy[locale] ?? copy.en;
}
