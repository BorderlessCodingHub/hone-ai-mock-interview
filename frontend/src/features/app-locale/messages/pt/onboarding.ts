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
  buttons: {
    back: "Voltar",
    close: "Fechar",
    last: "Concluir",
    next: "Próximo",
    nextWithProgress: "Próximo ({current}/{total})",
    skip: "Pular tour",
  },
};
