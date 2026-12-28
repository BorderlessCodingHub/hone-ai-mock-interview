import type { DashboardMessages } from "../en/dashboard";

/** Brazilian Portuguese copy for the `dashboard` namespace. Same shape as en. */
export const dashboard: DashboardMessages = {
  tabs: {
    overview: "Visão geral",
    feedback: "Feedback",
  },
  sectionsLabel: "Seções do painel",
  loadError: "Não conseguimos carregar seu painel",
  hero: {
    greeting: (name: string) => `Que bom te ver de novo, ${name}.`,
    greetingNoName: "Que bom te ver de novo.",
    welcome: (name: string) => `Boas-vindas, ${name}.`,
    welcomeNoName: "Boas-vindas ao Hone.",
  },
  nextStep: {
    eyebrow: "Seu próximo passo",
    uploadResume: {
      title: "Envie seu currículo",
      reason:
        "Toda entrevista é montada a partir do seu currículo, então ele vem primeiro.",
      action: "Enviar currículo",
    },
    resumeProcessing: {
      title: "Seu currículo está quase pronto",
      reason:
        "Estamos lendo agora. Você pode começar uma entrevista assim que ele ficar pronto.",
      action: "Ver currículos",
    },
    continueInterview: {
      title: "Continue de onde parou",
      reason: (answered: number, total: number, level: string) =>
        `${answered} de ${total} ${total === 1 ? "pergunta respondida" : "perguntas respondidas"} · nível ${level}.`,
      action: "Continuar entrevista",
    },
    studyTopic: {
      title: (topic: string) => `Pratique “${topic}”`,
      reason:
        "Um tópico de alta prioridade das suas entrevistas. Uma sessão de revisão curta ajuda a fixar.",
      action: "Praticar este tópico",
      quotaExhausted: "Ver seu plano de estudos",
    },
    startInterview: {
      title: "Comece uma nova entrevista",
      reason:
        "Algumas entrevistas por semana já bastam para ver progresso de verdade.",
      action: "Começar entrevista",
    },
    firstInterview: {
      title: "Faça sua primeira entrevista simulada",
      reason: "Escolha o nível e quantas perguntas você quer responder.",
      action: "Começar entrevista",
    },
    newInterview: "Nova entrevista",
    continueInterviewShort: "Continuar entrevista",
    viewFeedback: "Ver feedback",
  },
  explainer: {
    title: "Como o Hone funciona",
    steps: {
      resume: {
        title: "Envie seu currículo",
        description: "O entrevistador pergunta sobre a sua experiência real.",
      },
      interview: {
        title: "Faça uma entrevista simulada",
        description:
          "Responda por texto ou voz, no nível que você quer alcançar.",
      },
      study: {
        title: "Estude o que apareceu",
        description: "Cada entrevista deixa tópicos que valem uma revisão.",
      },
    },
  },
  progress: {
    ariaLabel: "Seu progresso",
    preview: {
      title: "Seu progresso aparece aqui",
      description:
        "Comece sua primeira entrevista e seus dados vão aparecer aqui: os tópicos que você aprender e seu ritmo de prática por semana.",
      action: "Começar a primeira entrevista",
    },
    study: {
      eyebrow: "Estudos",
      title: "Progresso nos estudos",
      percentLabel: (percent: number) =>
        `${percent}% dos seus tópicos aprendidos`,
      learned: (count: number) =>
        `${count} ${count === 1 ? "aprendido" : "aprendidos"}`,
      open: (count: number) => `${count} para estudar`,
      learnedThisMonth: (count: number) =>
        count === 0
          ? "Nenhum aprendido neste mês ainda"
          : `${count} ${count === 1 ? "aprendido" : "aprendidos"} neste mês`,
      openByPriority: "Ainda para estudar, por prioridade",
      allLearned: "Você aprendeu todos os tópicos até agora. Mandou bem.",
      empty:
        "Os tópicos para estudar aparecem aqui depois de cada entrevista concluída.",
      goToStudy: "Ir para estudos",
    },
    rhythm: {
      eyebrow: "Prática",
      title: "Ritmo de prática",
      finishedInRange: (count: number) =>
        `${count} ${count === 1 ? "entrevista concluída" : "entrevistas concluídas"} nas últimas 6 semanas`,
      streak: (days: number) =>
        `${days} ${days === 1 ? "dia seguido" : "dias seguidos"}`,
      noStreak: "Nenhuma sequência ainda",
      keepStreak: "Pratique hoje para manter a sequência.",
      startStreak: "Pratique hoje para começar uma.",
      practicedToday: "Você praticou hoje.",
      empty:
        "Seu ritmo de prática aparece aqui depois da primeira entrevista concluída.",
      chartLabel: "Entrevistas concluídas por semana",
      thisWeek: "Esta semana",
      weekOf: (date: string, count: number) =>
        `Semana de ${date}: ${count} ${count === 1 ? "entrevista" : "entrevistas"}`,
    },
  },
  levels: {
    entry: "Júnior",
    mid: "Pleno",
    senior: "Sênior",
  },
  reviewItems: {
    eyebrow: "Feedback",
    title: "Lista de estudos",
    description: "Tópicos identificados nas suas entrevistas simuladas.",
    emptyTitle: "Sua lista de estudos está em dia",
    emptyDescription:
      "Nada para revisar agora. A próxima entrevista pode trazer tópicos novos.",
    newTitle: "Os tópicos para estudar aparecem aqui",
    newDescription:
      "Termine sua primeira entrevista e o Hone separa aqui os pontos que valem uma revisão.",
    startPractice: "Começar entrevista",
  },
  sessions: {
    eyebrow: "Histórico de prática",
    title: "Sessões recentes",
    emptyTitle: "Suas entrevistas aparecem aqui",
    emptyDescription:
      "Comece sua primeira entrevista e seu histórico vai aparecer aqui.",
    startPractice: "Começar entrevista",
    listLabel: "Sessões de entrevista recentes e seu progresso",
    columns: {
      date: "Data",
      level: "Nível",
      progress: "Progresso",
      status: "Status",
      action: "Ação",
    },
    finished: "Concluída",
    active: "Em andamento",
    turns: "turnos",
    viewHistory: "Ver histórico",
    continue: "Continuar",
  },
  panelToggle: {
    show: "Mostrar",
    hide: "Ocultar",
    showLabel: (label: string) => `Mostrar ${label}`,
    hideLabel: (label: string) => `Ocultar ${label}`,
  },
};
