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
  session: {
    title: (level: string) => `Entrevista simulada · ${level}`,
    questions: (count: number) =>
      `${count} ${count === 1 ? "pergunta" : "perguntas"}`,
    resumeLine: (resumeName: string) => `Currículo: ${resumeName}`,
    completed: "Concluída",
  },
  list: {
    toggleLabel: "relatórios de feedback",
    backToReport: "Voltar ao relatório",
    loading: "Carregando feedbacks…",
    errorTitle: "Os relatórios não carregaram",
    errorFallback: "Não foi possível carregar os relatórios de feedback",
    emptyTitle: "Seus feedbacks aparecem aqui",
    emptyDescription:
      "Termine uma entrevista para receber a avaliação de cada resposta e os tópicos para estudar.",
    goPractice: "Começar entrevista",
    unfinishedDescription:
      "Você tem uma entrevista em andamento. Termine para ver o feedback dela aqui.",
    continueInterview: "Continuar entrevista",
    deleteTitle: "Excluir feedback",
    deleteAriaLabel: (label: string) => `Excluir feedback: ${label}`,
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
    score: {
      title: "Nota da entrevista",
      label: (score: number, band: string) => `Nota ${score} de 100, ${band}`,
      outOf: "de 100",
      bands: { developing: "Em desenvolvimento", good: "Boa", ready: "Pronto" },
      deltaUp: (delta: number) =>
        `+${delta} desde sua última entrevista neste nível`,
      bandHint: {
        developing: "Construindo os hábitos. Cada entrevista faz a nota andar.",
        good: "Respostas sólidas. Poucos hábitos te separam do pronto.",
        ready: "Pronto para a entrevista de verdade neste nível.",
      },
      howToImprove: "Como a nota funciona",
    },
    title: "Detalhes do feedback",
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
    generatingTopics:
      "Seus tópicos de estudo estão sendo gerados. Ficam prontos em instantes.",
  },
};
