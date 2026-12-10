import type { InterviewLocale } from "@/types/interview";

/**
 * The first candidate message, sent to the AI to start the interview (and
 * shown on the start button). It is conversation content, so it follows the
 * interview language, not the app language. The text around the button is
 * UI copy (`t.interview.chat.welcome`).
 */
const READY_MESSAGE: Record<InterviewLocale, string> = {
  en: "Hi, I'm ready for the interview!",
  pt: "Olá, estou pronto para a entrevista!",
};

export function getInterviewReadyMessage(locale: InterviewLocale): string {
  return READY_MESSAGE[locale];
}
