import type { PracticeMessages } from "../en/practice";

/** Brazilian Portuguese copy for the `practice` namespace. Same shape as en. */
export const practice: PracticeMessages = {
  levels: {
    entry: "Júnior",
    mid: "Pleno",
    senior: "Sênior",
  },
  turnsCount: (n: number) => (n === 1 ? "1 turno" : `${n} turnos`),
  numberOfTurns: "Número de turnos",
  increaseTurns: "Aumentar o número de turnos",
  decreaseTurns: "Diminuir o número de turnos",
  jobDescription: "Descrição da vaga (opcional)",
  jobDescriptionPlaceholder:
    "Cole o anúncio de uma vaga para adaptar as perguntas a um cargo específico…",
  jobDescriptionTooLong: (max: number) =>
    `A descrição da vaga pode ter no máximo ${max} caracteres.`,
  notAuthenticated: "Sessão expirada. Entre novamente.",
  interviewLanguage: {
    label: "Idioma da entrevista",
    updateFailed: "Não foi possível atualizar o idioma da entrevista",
  },
  panel: {
    title: "Painel de prática",
    toggleLabel: "configurações de prática e histórico",
    backToChat: "Voltar à conversa",
    activeResume: "Currículo ativo",
    loadingResumes: "Carregando currículos…",
    resumesLoadFailed: "Não foi possível carregar os currículos",
    noResumeBefore: "Nenhum currículo pronto.",
    noResumeLink: "Envie um",
    noResumeAfter: "para começar a praticar.",
    difficulty: "Nível de dificuldade",
    startNew: "Nova prática",
    selectResumeFirst: "Envie e selecione um currículo primeiro.",
    sessionCreated: "Nova sessão de entrevista criada!",
    createFailed: "Não foi possível criar a sessão de entrevista",
    loadMoreFailed: "Não foi possível carregar mais sessões",
    loading: "Carregando prática…",
  },
  history: {
    title: "Conversas anteriores",
    loading: "Carregando sessões…",
    loadFailed: "Não foi possível carregar as sessões anteriores",
    emptyTitle: "Nenhuma sessão anterior",
    emptyDescription: "Comece uma nova prática acima para montar seu histórico.",
    finished: "Concluída",
    active: "Em andamento",
    sessionMeta: (level: string, turn: number, total: number) =>
      `${level} · ${turn}/${total} turnos`,
    deleteLabel: "Excluir conversa",
    deleted: "Sessão excluída",
    deleteFailed: "Não foi possível excluir a sessão",
    loadMore: "Carregar mais",
    deleteTitle: "Excluir esta conversa?",
    deleteDescription:
      "A sessão de entrevista e as mensagens serão excluídas permanentemente. Essa ação não pode ser desfeita.",
  },
  pane: {
    sessionsUnavailable:
      "Não foi possível carregar os dados da sessão. A conversa da entrevista está indisponível.",
    resumesUnavailable:
      "Não foi possível carregar os currículos. Não dá para iniciar uma nova entrevista agora.",
    emptyTitle: "Entrevista simulada com IA",
    emptyDescription:
      "Aprimore sua comunicação em system design e código com um entrevistador de IA em tempo real.",
    uploadFirst: "Envie seu currículo em PDF para começar a praticar.",
    selectOrStart:
      "Escolha uma conversa anterior no histórico ou comece uma nova prática no painel lateral.",
    goToResumes: "Ir para Currículos",
  },
  newSession: {
    title: "Escolha o nível da entrevista",
    resumeLabel: (name: string) => `Currículo: ${name}`,
    resumeStatus: {
      processing: "processando",
      ready: "pronto",
      failed: "falhou",
    },
    noResumeTitle: "Nenhum currículo selecionado",
    noResumeDescription:
      "Escolha ou envie um currículo antes de começar uma entrevista.",
    chooseResume: "Escolher um currículo",
    resumeLoadFailedTitle: "Seu currículo não carregou",
    resumeLoadFailedMessage: "Não foi possível carregar o currículo selecionado",
    difficulty: "Dificuldade",
    missingResume: "Nenhum currículo selecionado. Envie um PDF primeiro.",
    resumeNotReady: "O currículo ainda não está pronto.",
    createFailed: "Não foi possível criar a sessão",
    starting: "Iniciando…",
    start: "Começar entrevista",
  },
  openInterview: {
    title: "Você tem uma entrevista em andamento",
    startedAt: (when: string) => `Ela começou ${when}.`,
    moreOpen: (n: number) =>
      n === 1
        ? "Você também tem mais 1 entrevista aberta."
        : `Você também tem mais ${n} entrevistas abertas.`,
    finishNote:
      "Ao encerrar, ela termina agora e você recebe feedback sobre o que respondeu até aqui.",
    continue: "Continuar essa entrevista",
    finishAndStart: "Encerrar e começar uma nova",
    finishing: "Encerrando…",
    startAnyway: "Começar uma nova mesmo assim",
    finishFailed:
      "Não foi possível encerrar essa entrevista. Tente de novo.",
  },
};
