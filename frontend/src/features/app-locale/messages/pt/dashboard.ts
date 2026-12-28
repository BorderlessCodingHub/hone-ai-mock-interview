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
        description:
          "Cada entrevista deixa tópicos para revisar, e o seu progresso aparece aqui.",
      },
    },
  },
  stats: {
    ariaLabel: "Resumo da sua atividade de entrevistas",
    completed: {
      label: "Sessões concluídas",
      sub: "Entrevistas simuladas finalizadas",
    },
    active: {
      label: "Sessões ativas",
      sub: "Em andamento",
    },
    review: {
      label: "Itens de revisão",
      sub: "Tópicos na sua lista de estudos",
    },
    level: {
      label: "Nível mais alto",
      sub: "Entre as sessões concluídas",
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
      "Conclua uma entrevista para descobrir tópicos que valem uma revisão.",
    startPractice: "Começar a praticar",
  },
  sessions: {
    eyebrow: "Histórico de prática",
    title: "Sessões recentes",
    emptyTitle: "Nenhuma sessão ainda",
    emptyDescription:
      "Comece uma entrevista simulada para montar seu histórico de prática.",
    startPractice: "Começar a praticar",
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
