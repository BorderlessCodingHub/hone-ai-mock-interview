import type { OnboardingMessages } from "../en/onboarding";

/** Brazilian Portuguese copy for the `onboarding` namespace. Same shape as en. */
export const onboarding: OnboardingMessages = {
  steps: {
    welcome: {
      title: "Boas-vindas ao Hone",
      content:
        "Um tour de 30 segundos para você ver como fazer entrevistas simuladas e transformar o feedback em um plano de estudos.",
    },
    uploadResume: {
      title: "Primeiro, envie seu currículo",
      content:
        "Vá em Currículos (em Mais, ou na barra lateral) e envie um PDF. O Hone lê o arquivo e o marca como Pronto: as perguntas da entrevista são baseadas nele.",
    },
    startPractice: {
      title: "Depois, comece uma entrevista simulada",
      content:
        "Abra Praticar, escolha o currículo que você enviou, o idioma e o nível (Júnior, Pleno ou Sênior) e toque em Nova prática.",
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
      body: "Envie seu currículo e o Hone lê ele junto com a vaga que você quer, e pergunta o que um entrevistador de verdade perguntaria.",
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
    startWithUpload: "Enviar meu currículo para começar",
    firstStepLabel: "Primeiro passo",
    firstStep:
      "Envie seu currículo (PDF) em Currículos: as perguntas são baseadas nele.",
    explore: "Explorar o painel",
  },
  profileCard: {
    title: "Suas preferências de prática",
    empty:
      "Conte ao Hone sua vaga, nível e objetivo para personalizar sua prática.",
    redo: "Refazer minhas respostas",
    replay: "Rever como funciona",
  },
  tour: {
    label: "Tour do Hone",
    done: "Ir para o meu painel",
    videoLabels: {
      welcome:
        "O painel do Hone no celular, do cartão de boas-vindas aos cartões de progresso",
      uploadResume:
        "Escolhendo um PDF na página Currículos e enviando, até ele aparecer como Pronto e Ativo",
      startPractice:
        "Abrindo Praticar, escolhendo o currículo e o nível, tocando em Nova prática e recebendo a primeira pergunta",
      stats: "Os cartões de progresso no painel",
      reviewItems: "A lista de estudos no painel",
      sessions: "As sessões recentes no painel e uma delas aberta",
      mobileNav: "A barra de abas embaixo: Praticar, Estudar, Feedback e Mais",
    },
  },
};
