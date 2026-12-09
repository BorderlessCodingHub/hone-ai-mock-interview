import type { InterviewLocale } from "@/types/interview";

export type InterviewActionsCopy = {
  groupLabel: string;
  repeat: string;
  repeatLabel: string;
  skip: string;
  skipLabel: string;
  end: string;
  endLabel: string;
  working: string;
  endTitle: string;
  endDescription: string;
  endDraftNote: string;
  endConfirm: string;
  skipTitle: string;
  skipDescription: string;
  skipConfirm: string;
  cancel: string;
  keepAnswering: string;
  chipRepeat: string;
  chipSkip: string;
  chipEnd: string;
  endedEarly: string;
  endedToast: string;
  endedBanner: string;
  /** "Ended early · 3 of 8 questions" */
  endedEarlyStatus: (reached: number, total: number) => string;
  skippedCount: (count: number) => string;
};

const copy: Record<InterviewLocale, InterviewActionsCopy> = {
  en: {
    groupLabel: "Question actions",
    repeat: "Repeat",
    repeatLabel: "Ask the interviewer to repeat the question",
    skip: "Skip",
    skipLabel: "Skip this question",
    end: "End interview",
    endLabel: "End the interview now",
    working: "Working…",
    endTitle: "End the interview now?",
    endDescription: "You'll get feedback on what you answered so far.",
    endDraftNote: "Your unsent answer won't be included.",
    endConfirm: "End interview",
    skipTitle: "Skip this question?",
    skipDescription: "Your unsent answer will be discarded.",
    skipConfirm: "Skip question",
    cancel: "Cancel",
    keepAnswering: "Keep answering",
    chipRepeat: "You asked to repeat the question",
    chipSkip: "You skipped this question",
    chipEnd: "You ended the interview early",
    endedEarly: "Ended early",
    endedToast: "Interview ended. Review your feedback below.",
    endedBanner: "Interview ended early",
    endedEarlyStatus: (reached, total) =>
      `Ended early · ${reached} of ${total} ${total === 1 ? "question" : "questions"}`,
    skippedCount: (count) =>
      `${count} ${count === 1 ? "question" : "questions"} skipped`,
  },
  pt: {
    groupLabel: "Ações da pergunta",
    repeat: "Repetir",
    repeatLabel: "Pedir ao entrevistador para repetir a pergunta",
    skip: "Pular",
    skipLabel: "Pular esta pergunta",
    end: "Encerrar",
    endLabel: "Encerrar a entrevista agora",
    working: "Aguarde…",
    endTitle: "Encerrar a entrevista agora?",
    endDescription: "Você vai receber feedback sobre o que respondeu até aqui.",
    endDraftNote: "Sua resposta não enviada não será incluída.",
    endConfirm: "Encerrar entrevista",
    skipTitle: "Pular esta pergunta?",
    skipDescription: "Sua resposta não enviada será descartada.",
    skipConfirm: "Pular pergunta",
    cancel: "Cancelar",
    keepAnswering: "Continuar respondendo",
    chipRepeat: "Você pediu para repetir a pergunta",
    chipSkip: "Você pulou esta pergunta",
    chipEnd: "Você encerrou a entrevista antes do fim",
    endedEarly: "Encerrada antes",
    endedToast: "Entrevista encerrada. Veja seu feedback abaixo.",
    endedBanner: "Entrevista encerrada antes do fim",
    endedEarlyStatus: (reached, total) =>
      `Encerrada antes · ${reached} de ${total} ${total === 1 ? "pergunta" : "perguntas"}`,
    skippedCount: (count) =>
      `${count} ${count === 1 ? "pergunta pulada" : "perguntas puladas"}`,
  },
};

export function getInterviewActionsCopy(
  locale: InterviewLocale,
): InterviewActionsCopy {
  return copy[locale] ?? copy.en;
}
