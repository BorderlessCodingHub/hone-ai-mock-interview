import type { FeedbackMessages } from "../en/feedback";

/** Brazilian Portuguese copy for the `feedback` namespace. Same shape as en. */
export const feedback: FeedbackMessages = {
  title: "Feedback",
  resumeFallback: "Currículo",
  levels: {
    entry: "Júnior",
    mid: "Pleno",
    senior: "Sênior",
  },
  list: {
    toggleLabel: "relatórios de feedback",
    backToReport: "Voltar ao relatório",
    loading: "Carregando feedbacks…",
    errorTitle: "Os relatórios não carregaram",
    errorFallback: "Não foi possível carregar os relatórios de feedback",
    emptyTitle: "Nenhum feedback ainda",
    emptyDescription: "Conclua uma entrevista para ver o feedback dela aqui.",
    goPractice: "Ir praticar",
    deleteTitle: "Excluir feedback",
    deleteAriaLabel: (resumeName: string) =>
      `Excluir feedback de ${resumeName}`,
  },
  deleteDialog: {
    title: "Excluir este feedback?",
    description:
      "Esta entrevista e a conversa dela serão excluídas permanentemente. Os tópicos de estudo e as respostas insuficientes são mantidos.",
  },
  detailsUnavailable:
    "Os detalhes do feedback estão indisponíveis porque os relatórios não carregaram.",
  selectTitle: "Selecione um relatório de feedback",
  selectDescription:
    "Escolha a avaliação de uma entrevista concluída para ver os detalhes e os tópicos gerados.",
  detail: {
    title: "Detalhes do feedback",
    sourceResume: (resumeName: string) => `Currículo: ${resumeName}`,
    loading: "Carregando detalhes do feedback…",
    errorTitle: "Não foi possível carregar este feedback",
    errorFallback: "Não foi possível carregar os detalhes do feedback",
    generalFeedback: "Feedback geral",
    noGeneralFeedback: "Nenhum feedback geral encontrado",
    studyTopics: "Tópicos de estudo gerados",
    loadingTopics: "Carregando tópicos…",
    topicsErrorTitle: "Os tópicos de estudo não carregaram",
    topicsErrorFallback: "Não foi possível carregar os tópicos de estudo",
    noStudyTopics: "Nenhum tópico de estudo gerado",
  },
};
