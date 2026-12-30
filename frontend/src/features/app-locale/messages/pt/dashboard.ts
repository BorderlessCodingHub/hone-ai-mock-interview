import type { DashboardMessages } from "../en/dashboard";

/** Brazilian Portuguese copy for the `dashboard` namespace. Same shape as en. */
export const dashboard: DashboardMessages = {
  tabs: {
    overview: "Visão geral",
    feedback: "Feedback",
  },
  sectionsLabel: "Seções do painel",
  loading: "Carregando seu painel…",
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
    reviewFlashcards: {
      title: (count: number) => `Revisar flashcards (${count} para hoje)`,
      reason:
        "Alguns minutos de revisão espaçada mantêm fresco o que você estudou antes da próxima entrevista.",
      action: "Revisar flashcards",
    },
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
      inProgress: (count: number) => `${count} em andamento`,
      inProgressHint:
        "Com argumento montado ou praticados, ainda sem marcar como aprendido.",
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
  evolution: {
    eyebrow: "Progresso",
    title: "Sua evolução",
    ariaLabel: "Sua evolução",
    empty: {
      title: "Faça mais uma entrevista para ver sua evolução",
      description:
        "Sua linha de nota começa quando duas entrevistas têm nota. Enquanto isso, seu progresso nos estudos e nos flashcards aparece abaixo.",
      action: "Começar entrevista",
    },
    celebration: {
      record: (score: number) => `Novo recorde: ${score}`,
      mastered: (count: number) =>
        `${count} ${count === 1 ? "tópico dominado" : "tópicos dominados"}`,
      dismiss: "Fechar",
    },
    goal: {
      title: "Meta semanal",
      progress: (done: number, goal: number) =>
        `${done} de ${goal} ${goal === 1 ? "entrevista" : "entrevistas"} nesta semana`,
      reached: "Meta da semana batida. Mandou bem.",
      remaining: (count: number) =>
        count === 1
          ? "Falta 1 para bater sua meta."
          : `Faltam ${count} para bater sua meta.`,
      noGoal: "Escolha quantas entrevistas você quer fazer por semana.",
      set: "Definir meta",
      edit: "Mudar meta",
      save: "Salvar",
      cancel: "Cancelar",
      clear: "Remover meta",
      inputLabel: "Entrevistas por semana",
      decrease: "Uma a menos",
      increase: "Uma a mais",
      perWeek: (count: number) => `${count} por semana`,
      saveError: "Não conseguimos salvar sua meta. Tente de novo.",
    },
    score: {
      title: "Nota das entrevistas",
      trendUp: (from: number, to: number, count: number) =>
        `De ${from} para ${to} em ${count} entrevistas`,
      trendSteady: (average: number, count: number) =>
        `Média de ${average} nas suas últimas ${count} entrevistas`,
      best: (best: number) => `Seu melhor até agora: ${best}`,
      sameLevel: (level: string) => `Entrevistas de nível ${level}`,
      allLevels: "Todos os níveis",
      chartLabel:
        "Nota das entrevistas ao longo do tempo, com as faixas de nota",
      point: (date: string, score: number, band: string) =>
        `${date}: ${score} (${band})`,
      tableCaption: "Notas por entrevista",
      date: "Data",
      level: "Nível",
      scoreColumn: "Nota",
    },
    interviews: {
      title: "Entrevistas",
      total: (count: number) =>
        `${count} ${count === 1 ? "concluída" : "concluídas"} nos últimos 6 meses`,
      chartLabel: "Entrevistas concluídas por mês",
      monthOf: (month: string, count: number) =>
        `${month}: ${count} ${count === 1 ? "entrevista" : "entrevistas"}`,
      levels: "Níveis praticados",
      levelCount: (count: number) =>
        `${count} ${count === 1 ? "entrevista" : "entrevistas"}`,
    },
    study: {
      title: "Tópicos de estudo",
      generated: (count: number) =>
        `${count} ${count === 1 ? "gerado" : "gerados"}`,
      reviewed: (count: number) =>
        `${count} ${count === 1 ? "revisado" : "revisados"}`,
      learned: (count: number) =>
        `${count} ${count === 1 ? "aprendido" : "aprendidos"}`,
      conversion: (percent: number) =>
        `${percent}% dos tópicos gerados já foram aprendidos`,
      chartLabel: "Tópicos de estudo ao longo do tempo, acumulado",
      series: {
        generated: "Gerados",
        reviewed: "Revisados",
        learned: "Aprendidos",
      },
      weekOf: (
        date: string,
        generated: number,
        reviewed: number,
        learned: number,
      ) =>
        `Semana de ${date}: ${generated} gerados, ${reviewed} revisados, ${learned} aprendidos`,
      empty:
        "Os tópicos para estudar aparecem aqui depois de cada entrevista concluída.",
    },
    flashcards: {
      title: "Flashcards",
      due: (count: number) =>
        count === 0 ? "Nada para hoje" : `${count} para hoje`,
      inRotation: (count: number) =>
        `${count} ${count === 1 ? "cartão" : "cartões"} em rotação`,
      chartLabel: "Flashcards revisados por semana",
      weekOf: (date: string, count: number) =>
        `Semana de ${date}: ${count} ${count === 1 ? "cartão" : "cartões"}`,
      review: "Revisar agora",
      empty: "Revise seus primeiros flashcards e eles aparecem aqui.",
    },
    themes: {
      title: "Por tema",
      description: "Sua primeira entrevista em cada tema e a mais recente.",
      outcome: {
        covered: "Cobriu",
        partial: "Parcial",
        missed: "Faltou",
        skipped: "Pulou",
      },
      comparison: (theme: string, first: string, latest: string) =>
        `${theme}: ${first} na primeira, ${latest} na mais recente`,
      first: "Primeira",
      latest: "Recente",
      empty: "Um tema aparece aqui quando surge em duas entrevistas.",
    },
    topics: {
      title: "Tópicos dominados",
      description: "Estudados, revisados, argumentados e praticados.",
      inProgress: (count: number) => `${count} a caminho`,
    },
    thisWeek: "Esta semana",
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
