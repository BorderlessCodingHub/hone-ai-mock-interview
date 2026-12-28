import type { ResumesMessages } from "../en/resumes";

/** Brazilian Portuguese copy for the `resumes` namespace. Same shape as en. */
export const resumes: ResumesMessages = {
  title: "Meus currículos",
  description:
    "Envie, gerencie e escolha o currículo ativo para suas entrevistas simuladas com IA.",
  upload: {
    title: "Enviar novo currículo",
    selectPrompt: "Clique para selecionar um currículo",
    supportedFormats: "Aceitamos arquivos PDF e LaTeX (.tex)",
    invalidType: "Apenas arquivos PDF e TeX são permitidos",
    submit: "Enviar currículo",
    uploading: "Enviando currículo…",
    failed: "Falha no envio",
  },
  list: {
    title: "Currículos salvos",
    loading: "Carregando currículos…",
    errorTitle: "Não foi possível carregar seus currículos",
    errorFallback: "Não foi possível carregar os currículos",
    emptyTitle: "Seus currículos aparecem aqui",
    emptyDescription:
      "Envie seu currículo para começar a praticar: toda entrevista é montada a partir dele.",
    emptyAction: "Escolher arquivo",
  },
  status: {
    ready: "Pronto",
    processing: "Processando",
    failed: "Falhou",
  },
  active: "Ativo",
  setActive: "Definir como ativo",
  activeUpdated: "Currículo ativo atualizado!",
  downloadLabel: (name: string) => `Baixar ${name}`,
  downloadTitle: "Baixar currículo",
  downloadFailed: "Não foi possível baixar o currículo",
  deleteLabel: (name: string) => `Excluir ${name}`,
  deleteTitle: "Excluir currículo",
  confirmDelete: {
    title: "Excluir este currículo?",
    description:
      "O arquivo deste currículo será excluído permanentemente. Suas sessões de entrevista e dados de estudo continuam salvos.",
  },
  deleted: "Currículo excluído",
  deleteFailed: "Não foi possível excluir o currículo",
  previewLabel: (name: string) => `Pré-visualizar ${name}`,
  previewTitle: "Pré-visualizar currículo",
  preview: {
    dialogLabel: (name: string) => `Pré-visualização de ${name}`,
    close: "Fechar pré-visualização",
    download: "Baixar PDF",
    loading: "Abrindo PDF…",
    errorTitle: "Não foi possível abrir este PDF",
    errorFallback: "Não conseguimos exibir este arquivo. Tente novamente.",
    pageCount: (count: number) =>
      count === 1 ? "1 página" : `${count} páginas`,
    pageIndicator: (page: number, total: number) =>
      `Página ${page} de ${total}`,
    pageLabel: (page: number) => `Página ${page}`,
    zoomIn: "Ampliar",
    zoomFit: "Ajustar à largura",
    selectedAction: "Pré-visualizar PDF",
    selectedHint: "Confira o arquivo antes de enviar",
    pdfOnly: "Pré-visualização disponível só para PDF",
  },
  processing: {
    steps: {
      upload: "Enviando seu arquivo",
      experience: "Lendo sua experiência",
      skills: "Reunindo suas habilidades e projetos",
      profile: "Montando seu perfil de entrevista",
    },
    analyzing: "Analisando seu currículo",
    ready: "Seu currículo está pronto!",
    readyHint: "Você já pode começar uma entrevista de prática com ele.",
    waitHint: "Isso leva só alguns segundos.",
  },
  failure: {
    quota_exceeded: "Limite mensal de uso atingido — renova no próximo mês.",
    storage_failed: "Não foi possível salvar o arquivo — envie de novo.",
    queue_unavailable:
      "O processamento está temporariamente indisponível — envie de novo.",
    unreadable_file:
      "Não conseguimos ler este currículo — tente outro formato.",
    extraction_failed:
      "Não conseguimos analisar este currículo — tente novamente.",
    unknown: "Algo deu errado — envie o arquivo de novo.",
  },
};
