import type { ReviewMessages } from "../en/review";

/** Brazilian Portuguese copy for the `review` namespace. Same shape as en. */
export const review: ReviewMessages = {
  summary: {
    topicsReviewed: (n: number) =>
      n === 1 ? "1 tópico revisado" : `${n} tópicos revisados`,
    markedLearned: (n: number) =>
      n === 1 ? "1 marcado como aprendido" : `${n} marcados como aprendidos`,
    suggestedLearned: (n: number) =>
      n === 1
        ? "1 sugerido como aprendido"
        : `${n} sugeridos como aprendidos`,
    priorityChanges: (n: number) =>
      n === 1 ? "1 mudança de prioridade" : `${n} mudanças de prioridade`,
  },
  chat: {
    title: "Sessão de revisão",
    loading: "Carregando sessão de revisão…",
    errorTitle: "Não foi possível carregar esta sessão de revisão",
    loadFailed: "Não foi possível carregar a sessão de revisão",
    redirecting: "Redirecionando…",
    welcome: "Quando estiver pronto, clique para começar sua sessão de revisão.",
    start: "Iniciar sessão de revisão",
    evaluating: "Avaliando suas respostas…",
    nextTopic: "Próximo tópico",
    turnInProgress:
      "Sua resposta anterior ainda está sendo processada. Aguarde um momento.",
    streamFailed: "A resposta não chegou",
    progress: (
      topic: number,
      totalTopics: number,
      question: number,
      totalQuestions: number,
    ) =>
      `Tópico ${topic}/${totalTopics} — Pergunta ${question}/${totalQuestions}`,
  },
  report: {
    title: "Resultados da revisão",
    description:
      "Veja como foi a sessão e confirme o que acontece com sua lista de estudos.",
    loading: "Carregando relatório da revisão…",
    errorTitle: "Não foi possível carregar este relatório de revisão",
    applied: "Sugestões da revisão aplicadas",
    applyFailed: "Não foi possível aplicar as sugestões da revisão",
    missingPriority: (topic: string) => `Escolha uma prioridade para "${topic}"`,
    apply: "Aplicar",
    applying: "Aplicando…",
  },
  card: {
    evaluationUnavailable:
      "Avaliação indisponível — escolha um resultado abaixo",
    suggestedLearned: "Sugestão: marcar como aprendido",
    suggestedPriority: {
      high: "Sugestão: prioridade alta",
      medium: "Sugestão: prioridade média",
      low: "Sugestão: prioridade baixa",
    },
    noSuggestion: "Sem sugestão",
    outcome: "Resultado da revisão",
    keepActive: "Manter ativo",
    markLearned: "Marcar como aprendido",
    priority: "Prioridade",
    priorities: {
      low: "Baixa",
      medium: "Média",
      high: "Alta",
    },
  },
};
