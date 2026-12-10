import type { QuotaMessages } from "../en/quota";

/** Brazilian Portuguese copy for the `quota` namespace. Same shape as en. */
type QuotaKind = "practice" | "study";

const NOUN: Record<QuotaKind, { one: string; many: string }> = {
  practice: { one: "sessão de prática", many: "sessões de prática" },
  study: { one: "sessão de revisão", many: "sessões de revisão" },
};

const exhaustedTitle = (kind: QuotaKind, limit: number): string =>
  limit === 1
    ? `Você já usou sua ${NOUN[kind].one}`
    : `Você usou todas as ${limit} ${NOUN[kind].many}`;

export const quota: QuotaMessages = {
  remaining: (remaining: number, limit: number) =>
    `${remaining === 1 ? "Resta" : "Restam"} ${remaining} de ${limit} ${limit === 1 ? "sessão" : "sessões"}`,
  lastOne: "Última sessão por enquanto",
  exhaustedTitle,
  nextIn: "Próxima em",
  freeingUp: "Liberando uma sessão…",
  rolling:
    "As sessões são liberadas uma de cada vez, contando a partir do início de cada uma.",
  resumeIsFree: (kind: QuotaKind) =>
    kind === "practice"
      ? "Continuar uma entrevista que você já começou não consome sessão."
      : "Continuar uma revisão que você já começou não consome sessão.",
  continueLabel: (kind: QuotaKind) =>
    kind === "practice" ? "Continuar sua entrevista" : "Continuar sua revisão",
  continueShortLabel: (kind: QuotaKind) =>
    kind === "practice" ? "Continuar entrevista" : "Continuar revisão",
  announceExhausted: (kind: QuotaKind, limit: number) =>
    `${exhaustedTitle(kind, limit)}. Não é possível iniciar até uma ser liberada.`,
  announceAvailableAgain: (kind: QuotaKind) =>
    `Uma ${NOUN[kind].one} está disponível de novo.`,
  countdown: {
    hoursMinutes: (hours: number, minutes: number) =>
      `${hours}h ${minutes}min`,
    minutes: (minutes: number) => `${minutes}min`,
    minutesSeconds: (minutes: number, seconds: string) =>
      `${minutes}min ${seconds}s`,
    seconds: (seconds: number) => `${seconds}s`,
  },
};
