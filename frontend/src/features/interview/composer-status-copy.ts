import type { InterviewLocale } from "@/types/interview";

/** Notes around the composer: a restored draft, no connection. */
export type ComposerStatusCopy = {
  draftRestored: string;
  discard: string;
  discardLabel: string;
  offlineBanner: string;
  offlineHint: string;
  connectionLost: string;
  connectionLostDetail: string;
  resume: string;
  resumeLabel: string;
};

const copy: Record<InterviewLocale, ComposerStatusCopy> = {
  en: {
    draftRestored: "Draft restored",
    discard: "Discard",
    discardLabel: "Discard the restored draft",
    offlineBanner: "You're offline. Your draft is saved.",
    offlineHint: "Offline · you can send once you're back",
    connectionLost: "Connection lost",
    connectionLostDetail: "The reply didn't arrive. Your answer is safe.",
    resume: "Resume",
    resumeLabel: "Resume: ask for the interviewer's reply again",
  },
  pt: {
    draftRestored: "Rascunho restaurado",
    discard: "Descartar",
    discardLabel: "Descartar o rascunho restaurado",
    offlineBanner: "Você está sem conexão. Seu rascunho está salvo.",
    offlineHint: "Sem conexão · você poderá enviar quando voltar",
    connectionLost: "Conexão perdida",
    connectionLostDetail: "A resposta não chegou. Sua resposta está salva.",
    resume: "Retomar",
    resumeLabel: "Retomar: pedir a resposta do entrevistador de novo",
  },
};

export function getComposerStatusCopy(
  locale: InterviewLocale,
): ComposerStatusCopy {
  return copy[locale] ?? copy.en;
}
