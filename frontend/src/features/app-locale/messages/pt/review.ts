import type { ReviewMessages } from "../en/review";

/** Brazilian Portuguese copy for the `review` namespace. Same shape as en. */
export const review: ReviewMessages = {
  summary: {
    topicsReviewed: (n: number) =>
      n === 1 ? "1 tópico revisado" : `${n} tópicos revisados`,
    markedLearned: (n: number) =>
      n === 1 ? "1 marcado como aprendido" : `${n} marcados como aprendidos`,
    suggestedLearned: (n: number) =>
      n === 1 ? "1 sugerido como aprendido" : `${n} sugeridos como aprendidos`,
    priorityChanges: (n: number) =>
      n === 1 ? "1 mudança de prioridade" : `${n} mudanças de prioridade`,
  },
  chat: {
    title: "Sessão de revisão",
    loading: "Carregando sessão de revisão…",
    errorTitle: "Não foi possível carregar esta sessão de revisão",
    loadFailed: "Não foi possível carregar a sessão de revisão",
    redirecting: "Redirecionando…",
    welcome:
      "Quando estiver pronto, clique para começar sua sessão de revisão.",
    start: "Iniciar sessão de revisão",
    evaluating: "Avaliando suas respostas…",
    nextTopic: "Próximo tópico",
    turnInProgress:
      "Sua resposta anterior ainda está sendo processada. Aguarde um momento.",
    streamFailed: "A resposta não chegou",
    nothingToApply:
      "Sessão encerrada. Nenhum tópico foi respondido, então não há nada para aplicar.",
    progress: (
      topic: number,
      totalTopics: number,
      question: number,
      totalQuestions: number,
    ) =>
      `Tópico ${topic}/${totalTopics} — Pergunta ${question}/${totalQuestions}`,
  },
  actions: {
    groupLabel: "Ações da pergunta",
    repeat: "Repetir",
    repeatLabel: "Pedir a pergunta de novo",
    skip: "Pular tópico",
    skipLabel: "Pular este tópico e ir para o próximo",
    end: "Encerrar sessão",
    endLabel: "Encerrar a sessão de revisão agora",
    working: "Aguarde…",
    endTitle: "Encerrar a sessão de revisão agora?",
    endDescription:
      "Você vai receber resultados dos tópicos que respondeu. Tópicos pulados ou sem resposta ficam como estão.",
    endDraftNote: "Sua resposta não enviada não será incluída.",
    endConfirm: "Encerrar sessão",
    skipTitle: "Pular este tópico?",
    skipDescription:
      "Sua resposta não enviada será descartada e este tópico não será avaliado.",
    skipConfirm: "Pular tópico",
    cancel: "Cancelar",
    keepAnswering: "Continuar respondendo",
    chipRepeat: "Você pediu para repetir a pergunta",
    chipSkip: "Você pulou este tópico",
    chipEnd: "Você encerrou a sessão antes do fim",
    endedEarly: "Encerrada antes",
    endedToast: "Sessão encerrada. Veja seus resultados.",
    endedBanner: "Sessão encerrada antes do fim",
    endedEarlyStatus: (reached: number, total: number) =>
      `Encerrada antes · ${reached} de ${total} ${total === 1 ? "tópico" : "tópicos"}`,
    skippedCount: (count: number) =>
      `${count} ${count === 1 ? "tópico pulado" : "tópicos pulados"}`,
  },
  report: {
    title: "Resultados da revisão",
    description:
      "Veja como foi a sessão e confirme o que acontece com sua lista de estudos.",
    loading: "Carregando relatório da revisão…",
    errorTitle: "Não foi possível carregar este relatório de revisão",
    applied: "Sugestões da revisão aplicadas",
    applyFailed: "Não foi possível aplicar as sugestões da revisão",
    missingPriority: (topic: string) =>
      `Escolha uma prioridade para "${topic}"`,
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
    coverage: {
      skipped: "Pulado",
      not_answered: "Sem resposta",
    },
    notEvaluated:
      "Não avaliado. Este tópico continua na sua lista de estudos como está.",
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
