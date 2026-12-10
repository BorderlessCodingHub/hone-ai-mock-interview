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
    eyebrow: "Sua prática de entrevistas",
    greeting: (name: string) => `Que bom te ver de novo, ${name}.`,
    greetingNoName: "Que bom te ver de novo.",
    description:
      "Envie seu currículo e faça entrevistas simuladas com IA. Os itens de revisão aparecem quando você conclui uma sessão.",
    startPractice: "Começar a praticar",
    viewFeedback: "Ver feedback",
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
