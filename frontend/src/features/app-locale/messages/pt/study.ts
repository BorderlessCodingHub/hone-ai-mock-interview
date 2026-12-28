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
    emptyActiveTitle: "Seus tópicos de estudo aparecem aqui",
    emptyActiveDescription:
      "O Hone cria tópicos a partir dos pontos fracos das suas entrevistas. Faça uma entrevista e eles aparecem aqui.",
    goToPractice: "Começar entrevista",
    emptyLearnedTitle: "Nenhum tópico aprendido ainda",
    emptyLearnedDescription:
      "Os tópicos que você marcar como aprendidos vêm para cá.",
    loadingAnswers: "Carregando respostas…",
    answersErrorTitle: "As respostas insuficientes não carregaram",
    answersErrorFallback:
      "Não foi possível carregar as respostas insuficientes",
    emptyAnswersTitle: "Nenhuma resposta insuficiente ainda",
    emptyAnswersDescription:
      "Respostas que precisam de mais trabalho aparecem aqui depois de uma entrevista simulada.",
  },
  selection: {
    selected: (n: number) => (n === 1 ? "1 selecionado" : `${n} selecionados`),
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
    emptyDescription:
      "Conclua uma sessão de revisão para montar seu histórico.",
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
  /** The 5-step study roadmap of one topic (/study/topic/[id]). */
  roadmap: {
    study: "Estudar",
    studyLabel: (topic: string) => `Estudar "${topic}"`,
    back: "Voltar para Estudar",
    eyebrow: "Roteiro de estudo",
    intro:
      "O jeito sugerido de estudar: primeiro assista, entenda e anote, depois faça sozinho.",
    progress: (done: number, total: number) => `${done} de ${total}`,
    progressLabel: (done: number, total: number) =>
      `${done} de ${total} passos feitos`,
    allDone: "Todos os passos feitos. Mandou bem.",
    markDone: (step: string) => `Marcar "${step}" como feito`,
    notFoundTitle: "Não encontramos este tópico",
    notFoundDescription:
      "Talvez ele tenha sido excluído. Volte para Estudar e escolha outro.",
    loadError: "Não conseguimos carregar este tópico",
    learnedBadge: "Aprendido",
    card: {
      progress: (done: number, total: number) => `Roteiro ${done}/${total}`,
      progressLabel: (done: number, total: number) =>
        `Roteiro de estudo: ${done} de ${total} etapas feitas`,
      notes: "Suas anotações",
    },
    steps: {
      watch: {
        title: "Assista",
        description:
          "Procure um vídeo ou artigo curto que explique o tópico. As buscas abrem em outra aba.",
        youtube: "Buscar no YouTube",
        google: "Buscar no Google",
        newTab: "(abre em outra aba)",
      },
      understand: {
        title: "Entenda",
        description: "Enquanto assiste, procure a resposta para estas perguntas:",
        whatIsIt: "O que é?",
        whyExists: "Por que existe? Que problema resolve?",
        whenNot: "Quando NÃO usar?",
        context: "Por que apareceu na sua entrevista",
      },
      notes: {
        title: "Anote",
        description: "Com as suas palavras. Fica salvo na sua conta enquanto você digita.",
        definition: "Definição em 1 frase",
        example: "Um exemplo do seu trabalho",
        tradeOff: "O trade-off principal",
        saving: "Salvando…",
        saved: "Salvo",
        notSaved: "Não salvo",
        saveFailed: "Ainda não foi salvo. Suas anotações estão guardadas neste aparelho.",
        saveFailedNoBackup: "Não deu para salvar. Copie suas anotações para outro lugar.",
        saveFailedFallback: "Tente de novo.",
        retry: "Tentar de novo",
      },
      alone: {
        title: "Faça sozinho",
        description: "Explique em voz alta em 60 segundos, sem olhar.",
        start: "Começar 60 s",
        reset: "Reiniciar",
        running: (seconds: number) => `Faltam ${seconds} s`,
        timeUp: "Tempo! Como foi?",
        tip: "Dica: comece pela resposta, depois o contexto.",
      },
      practice: {
        title: "Pratique no Hone",
        description:
          "Uma sessão de revisão curta sobre este tópico. Quando estiver firme, marque como aprendido.",
      },
    },
  },
  flashcards: {
    entry: {
      title: "Revisar flashcards",
      description:
        "Relembre seus tópicos de estudo, das suas entrevistas e das suas anotações.",
      due: (count: number) =>
        count === 1 ? "1 cartão para hoje" : `${count} cartões para hoje`,
      allDone: "Tudo revisado por hoje",
      open: "Revisar",
      openLabel: (count: number) =>
        `Revisar flashcards, ${count} para hoje`,
    },
    title: "Flashcards",
    back: "Voltar para Estudar",
    progress: (current: number, total: number) => `${current} de ${total}`,
    progressLabel: (done: number, total: number) =>
      `${done} de ${total} cartões revisados`,
    types: {
      auto: "Automático",
      definition: "Definição",
      example: "Exemplo",
      trade_off: "Trade-off",
    },
    front: {
      auto: (topic: string) => `${topic}: o que faltou na sua resposta?`,
      definition: (topic: string) => `O que é ${topic}?`,
      example: (topic: string) => `Dê um exemplo de ${topic}`,
      trade_off: (topic: string) => `Quando NÃO usar ${topic}?`,
    },
    backLabel: {
      auto: "Da sua entrevista",
      definition: "Sua anotação",
      example: "Sua anotação",
      trade_off: "Sua anotação",
    },
    flip: "Virar",
    flipLabel: "Virar o cartão para ver a resposta",
    tapToFlip: "Tente responder e depois vire o cartão.",
    remembered: "Lembrei",
    forgot: "Não lembrei",
    swipeHint: "Arraste para a direita se lembrou, para a esquerda se não.",
    keyboardHint: "Espaço vira · 1 não lembrei · 2 lembrei",
    nice: "Boa!",
    saveFailed: "Não deu para salvar esta resposta",
    summary: {
      title: "Sessão concluída",
      reviewed: "Revisados",
      remembered: "Lembrei",
      forgot: "Para rever",
      nextReview: (when: string) => `Próxima revisão: ${when}`,
      backToStudy: "Voltar para Estudar",
    },
    when: {
      today: "mais tarde hoje",
      tomorrow: "amanhã",
      inDays: (days: number) => `em ${days} dias`,
    },
    allDone: {
      title: "Tudo revisado por hoje",
      description: "Seus cartões voltam quando for hora de revisar de novo.",
    },
    empty: {
      title: "Ainda não há flashcards",
      description:
        "Cada tópico de estudo das suas entrevistas vira um flashcard aqui. Escreva suas anotações no roteiro de um tópico e elas viram flashcards aqui também.",
      action: "Ir para Estudar",
    },
    nudge: {
      text: "Escreva suas anotações no roteiro para criar cartões com suas palavras.",
      action: "Ir para Estudar",
    },
    loadError: "Não deu para carregar seus flashcards",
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
