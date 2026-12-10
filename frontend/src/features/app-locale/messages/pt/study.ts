import type { StudyMessages } from "../en/study";

/** Brazilian Portuguese copy for the `study` namespace. Same shape as en. */
export const study: StudyMessages = {
  title: "Estudar",
  description:
    "Organize sua lista de estudos e comece sessões de revisão focadas.",
  loadingPage: "Carregando Estudar…",
  backToStudy: "Voltar para Estudar",
  notAuthenticated: "Você não está autenticado",
  sessionNotFound: "Sessão de revisão não encontrada",
  tabs: {
    ariaLabel: "Status dos tópicos de estudo",
    active: "Ativos",
    learned: "Aprendidos",
    insufficient: "Respostas insuficientes",
  },
  hub: {
    maxSelection: (max: number) =>
      `Você pode selecionar no máximo ${max} tópicos por sessão`,
    startFailed: "Não foi possível iniciar a sessão de revisão",
    loadingTopics: "Carregando tópicos…",
    topicsErrorTitle: "Os tópicos de estudo não carregaram",
    topicsErrorFallback: "Não foi possível carregar os tópicos de estudo",
    emptyActiveTitle: "Nenhum tópico de estudo ativo ainda",
    emptyActiveDescription:
      "Faça uma entrevista simulada para gerar tópicos a partir do seu feedback.",
    goToPractice: "Ir para Praticar",
    emptyLearnedTitle: "Nenhum tópico aprendido ainda",
    loadingAnswers: "Carregando respostas…",
    answersErrorTitle: "As respostas insuficientes não carregaram",
    answersErrorFallback: "Não foi possível carregar as respostas insuficientes",
    emptyAnswersTitle: "Nenhuma resposta insuficiente ainda",
    emptyAnswersDescription:
      "Respostas que precisam de mais trabalho aparecem aqui depois de uma entrevista simulada.",
  },
  selection: {
    selected: (n: number) =>
      n === 1 ? "1 selecionado" : `${n} selecionados`,
    starting: "Iniciando…",
    start: "Iniciar sessão de revisão",
  },
  resumeBanner: {
    inProgress: "Continue sua sessão de revisão",
    pendingReview: "Revise as sugestões",
    resume: "Retomar",
  },
  priorityShort: {
    high: "Alta",
    medium: "Média",
    low: "Baixa",
  },
  priority: {
    high: "Prioridade alta",
    medium: "Prioridade média",
    low: "Prioridade baixa",
  },
  evaluation: {
    incorrect: "Incorreta",
    incomplete: "Incompleta",
    insufficient: "Insuficiente",
    satisfactory: "Satisfatória",
  },
  item: {
    select: (topic: string) => `Selecionar ${topic}`,
    learnedOn: (date: string) => `Aprendido em ${date}`,
    markLearned: "Marcar como aprendido",
    practice: "Praticar este tópico",
    practiceLabel: (topic: string) => `Praticar "${topic}"`,
    practiceQuotaExhausted:
      "Você usou todas as suas sessões de estudo por enquanto. Veja na página Estudar quando novas sessões liberam.",
    markLearnedShort: "Já aprendi",
    markLearnedLabel: (topic: string) => `Marcar "${topic}" como aprendido`,
    deleteLabel: (topic: string) => `Excluir "${topic}"`,
    showMore: "Ver mais",
    showLess: "Ver menos",
    addedOn: (date: string) => `Adicionado em ${date}`,
    reactivate: "Reativar",
    deleteTitle: "Excluir tópico de revisão?",
    deleteDescription: (topic: string) =>
      `Excluir "${topic}" da sua lista de estudos? Essa ação não pode ser desfeita.`,
  },
  weakAnswer: {
    question: "Pergunta",
    yourAnswer: "Sua resposta",
    feedback: "Feedback",
    deleteTitle: "Excluir esta resposta?",
    deleteDescription: (topic: string) =>
      `Excluir esta resposta insuficiente de "${topic}"? Essa ação não pode ser desfeita.`,
  },
  history: {
    title: "Sessões de revisão anteriores",
    toggleLabel: "sessões de revisão anteriores",
    loading: "Carregando sessões…",
    errorTitle: "As sessões não carregaram",
    errorFallback: "Não foi possível carregar as sessões anteriores",
    loadMoreFailed: "Não foi possível carregar mais sessões",
    emptyTitle: "Nenhuma sessão de revisão anterior",
    emptyDescription: "Conclua uma sessão de revisão para montar seu histórico.",
    loadMore: "Carregar mais",
    untitled: "Sessão sem título",
    completed: "Concluída",
    deleteAriaLabel: "Excluir sessão de revisão",
    deleteTitle: "Excluir esta sessão de revisão?",
    deleteDescription:
      "Esta sessão de revisão será excluída permanentemente. Essa ação não pode ser desfeita.",
  },
  session: {
    errorTitle: "Não foi possível carregar esta sessão",
    opening: "Abrindo sessão…",
    loading: "Carregando sessão…",
  },
  transcript: {
    title: "Resultados da sessão",
    loading: "Carregando transcrição…",
    errorTitle: "A transcrição não carregou",
    errorFallback: "Não foi possível carregar a transcrição",
    heading: "Transcrição da sessão",
    emptyTitle: "Nenhuma transcrição disponível",
    emptyDescription: "Esta sessão não tem perguntas e respostas salvas.",
    markedLearned: "Marcado como aprendido",
    keptActive: "Mantido ativo",
  },
  toasts: {
    topicDeleted: "Tópico excluído",
    topicDeleteFailed: "Não foi possível excluir o tópico",
    answerDeleted: "Resposta excluída",
    answerDeleteFailed: "Não foi possível excluir a resposta",
    sessionDeleted: "Sessão excluída",
    sessionDeleteFailed: "Não foi possível excluir a sessão",
    markedLearned: "Tópico marcado como aprendido",
    markLearnedFailed: "Não foi possível marcar o tópico como aprendido",
    reactivated: "Tópico reativado",
    reactivateFailed: "Não foi possível reativar o tópico",
  },
};
