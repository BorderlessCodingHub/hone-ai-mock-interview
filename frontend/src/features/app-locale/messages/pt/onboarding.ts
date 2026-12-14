import type { OnboardingMessages } from "../en/onboarding";

/** Brazilian Portuguese copy for the `onboarding` namespace. Same shape as en. */
export const onboarding: OnboardingMessages = {
  steps: {
    welcome: {
      title: "Boas-vindas ao Hone",
      content:
        "Um tour de 30 segundos para você ver como fazer entrevistas simuladas e transformar o feedback em um plano de estudos.",
    },
    startPractice: {
      title: "Comece uma entrevista simulada",
      content:
        "Envie seu currículo uma vez e comece suas sessões de prática por aqui. As perguntas se adaptam ao seu currículo e ao nível que você escolher — Júnior, Pleno ou Sênior.",
    },
    stats: {
      title: "Acompanhe seu progresso",
      content:
        "Suas sessões concluídas e ativas, o tamanho da sua lista de estudos e o nível mais alto que você alcançou ficam aqui.",
    },
    reviewItems: {
      title: "Sua lista de estudos",
      content:
        "Depois de cada sessão, seus pontos fracos viram itens de revisão aqui, para você saber exatamente o que revisar.",
    },
    sessions: {
      title: "Histórico de sessões",
      content:
        "Todas as suas entrevistas anteriores ficam aqui, para você reabrir o feedback quando quiser.",
    },
    navPractice:
      "Escolha um nível — Júnior, Pleno ou Sênior — e comece uma nova entrevista simulada a qualquer momento.",
    navFeedback:
      "Leia o feedback final de cada entrevista simulada que você concluiu.",
    navStudy:
      "Trabalhe seus itens de revisão um tópico por vez até fechar cada lacuna de conhecimento.",
    navResumes:
      "Envie e gerencie os currículos que o Hone usa para personalizar as perguntas da sua entrevista.",
    mobileNav: {
      title: "Navegação",
      content:
        "Praticar, Estudar e Feedback ficam a um toque, aqui embaixo. Em Mais você encontra Currículos, Perfil e todo o resto.",
    },
    done: {
      title: "Tudo pronto",
      content: "Esse é o app inteiro. Boa prática!",
    },
  },
  stories: {
    label: "Como o Hone funciona",
    position: (current: number, total: number) =>
      `Passo ${current} de ${total}`,
    close: "Fechar",
    next: "Próximo",
    previous: "Anterior",
    pause: "Pausar",
    play: "Continuar",
    gotIt: "Entendi",
    redoProfile: "Refazer minhas respostas",
    hint: "Toque para avançar · segure para pausar",
    loading: "Carregando vídeo",
    practice: {
      title: "Pratique em voz alta, onde estiver",
      body: "Responda por voz ou texto no celular. O entrevistador de IA faz perguntas de acompanhamento como um de verdade.",
      videoLabel:
        "Uma pessoa praticando respostas de entrevista em voz alta no celular",
    },
    tailored: {
      title: "Perguntas feitas para o seu currículo",
      body: "O Hone lê seu currículo e a vaga que você quer, e pergunta o que um entrevistador de verdade perguntaria.",
      videoLabel:
        "O app Hone no celular: Maya responde a uma pergunta e o entrevistador faz outra em seguida",
    },
    feedback: {
      title: "Feedback em cada entrevista",
      body: "Depois de cada sessão: o que foi bem, o que melhorar e por quê.",
      videoLabel:
        "A tela de feedback rolando pelos pontos fortes, pelo que melhorar e pelos temas",
    },
    study: {
      title: "Pontos fracos viram lista de estudo",
      body: "Temas para revisar de cada entrevista, prontos para estudar e treinar de novo.",
      videoLabel:
        "A tela de estudo com temas para revisar e botões para praticá-los",
    },
  },
  quiz: {
    label: "Configure sua prática",
    progress: (current: number, total: number) =>
      `Pergunta ${current} de ${total}`,
    back: "Voltar",
    close: "Fechar e ir para o painel",
    skip: "Pular",
    continue: "Continuar",
    multiHint: "Escolha quantas quiser",
    role: {
      title: "Para qual vaga você vai fazer entrevista?",
      subtitle: "Vamos ajustar as perguntas a ela.",
      options: {
        frontend: "Frontend",
        backend: "Backend",
        fullstack: "Full-stack",
        mobile: "Mobile",
        data: "Dados / IA",
        devops: "DevOps / Cloud",
        other: "Outra área",
      },
    },
    seniority: {
      title: "Qual é o seu nível?",
      subtitle: "Define a profundidade das perguntas de acompanhamento.",
      options: {
        junior: "Estágio / Júnior",
        mid: "Pleno",
        senior: "Sênior",
        staff: "Staff+",
      },
      hints: {
        junior: "Fundamentos e seus primeiros projetos",
        mid: "Entregar funcionalidades de ponta a ponta",
        senior: "Design, trade-offs e liderança",
        staff: "Arquitetura e impacto entre times",
      },
    },
    stack: {
      title: "Qual é a sua stack principal?",
      subtitle: "Escolha as ferramentas sobre as quais quer ser perguntado.",
      options: {
        react: "React",
        angular: "Angular",
        vue: "Vue",
        node: "Node.js",
        typescript: "TypeScript",
        java: "Java",
        python: "Python",
        go: "Go",
        dotnet: ".NET / C#",
        php: "PHP",
        ruby: "Ruby",
        kotlin: "Kotlin",
        swift: "Swift",
        flutter: "Flutter",
        sql: "SQL",
        aws: "AWS",
      },
    },
    goal: {
      title: "Qual é o seu objetivo agora?",
      subtitle: "Seu plano fica focado nele.",
      options: {
        firstJob: "Conseguir meu primeiro emprego",
        switchCompany: "Mudar de empresa",
        promotion: "Ser promovido",
        abroad: "Entrevistar para fora, em inglês",
        sharpen: "Só afiar minhas habilidades",
      },
    },
    timing: {
      title: "Quando é a sua próxima entrevista?",
      subtitle: "Define o ritmo do seu plano.",
      options: {
        week: "Esta semana",
        month: "Este mês",
        quarter: "Em 1 a 3 meses",
        none: "Ainda sem data",
      },
    },
    language: {
      title: "Em qual idioma vai ser a entrevista?",
      subtitle: "Suas entrevistas simuladas serão nesse idioma.",
      options: {
        pt: "Português",
        en: "Inglês",
      },
      confidenceTitle: "Quão confiante você se sente entrevistando nele?",
      confidence: {
        low: "Ainda nervoso",
        medium: "Chegando lá",
        high: "Confiante",
      },
    },
  },
  plan: {
    eyebrow: "Seu plano",
    title: (name: string) => `Tudo pronto, ${name}`,
    titleNoName: "Tudo pronto",
    subtitle:
      "É assim que o Hone vai funcionar para você. Dá para mudar quando quiser no seu Perfil.",
    focusLabel: "Foco",
    focus: (level: string, role: string) =>
      `Entrevistas de ${role} nível ${level}`,
    focusAny: "Entrevistas técnicas no seu nível",
    levelLabel: "Nível da prática",
    rhythmLabel: "Ritmo",
    rhythm: {
      daily: "Uma sessão curta por dia até a entrevista",
      threePerWeek: "Três sessões por semana",
      twoPerWeek: "Duas sessões por semana",
      weekly: "Uma sessão por semana para manter o ritmo",
    },
    languageLabel: "Idioma da entrevista",
    warmUp: "Comece com sessões mais curtas para aquecer",
    stackLabel: "Stack",
    goalLabel: "Objetivo",
    start: "Começar minha primeira prática",
    explore: "Explorar o painel",
  },
  profileCard: {
    title: "Suas preferências de prática",
    empty:
      "Conte ao Hone sua vaga, nível e objetivo para personalizar sua prática.",
    redo: "Refazer minhas respostas",
    replay: "Rever como funciona",
  },
  buttons: {
    back: "Voltar",
    close: "Fechar",
    last: "Concluir",
    next: "Próximo",
    nextWithProgress: "Próximo ({current}/{total})",
    skip: "Pular tour",
  },
};
