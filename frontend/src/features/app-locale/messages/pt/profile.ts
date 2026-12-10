import type { ProfileMessages } from "../en/profile";

/** Brazilian Portuguese copy for the `profile` namespace. Same shape as en. */
export const profile: ProfileMessages = {
  title: "Perfil do currículo",
  description:
    "Dados extraídos automaticamente pela IA do currículo que você enviou.",
  selectResume: "Currículo:",
  loadingProfiles: "Carregando perfis…",
  listErrorTitle: "Não foi possível carregar seus perfis",
  listErrorFallback: "Não foi possível carregar os perfis do currículo",
  emptyTitle: "Nenhum currículo pronto",
  emptyDescription:
    "Não encontramos nenhum currículo processado com sucesso. Envie um currículo primeiro.",
  goToResumes: "Ir para Currículos",
  sectionsLabel: "Seções do perfil do currículo",
  tabs: {
    personal: "Dados pessoais",
    experiences: "Experiência profissional",
    projects: "Projetos",
    skills: "Habilidades",
    certifications: "Certificações",
  },
  parsing: "Lendo os detalhes do currículo…",
  detailsErrorTitle: "Não foi possível carregar os detalhes do perfil",
  detailsErrorFallback: "Não foi possível carregar os detalhes do perfil",
  detailsUnavailable: "Os detalhes do perfil não estão disponíveis.",
  about: "Sobre",
  noSummary: "Nenhum resumo informado.",
  source: (fileName: string) => `Arquivo: ${fileName}`,
  workHistory: "Histórico profissional",
  noExperiences: "Nenhuma experiência profissional encontrada",
  technicalProjects: "Projetos técnicos",
  noProjects: "Nenhum projeto encontrado",
  professionalSkills: "Habilidades profissionais",
  noSkills: "Nenhuma habilidade encontrada",
  certificationsTitle: "Certificações e licenças",
  noCertifications: "Nenhuma certificação encontrada",
};
