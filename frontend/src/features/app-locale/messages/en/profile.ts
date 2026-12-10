/** English copy for the `profile` namespace. See ../../README.md. */
export const profile = {
  title: "Resume profile",
  description: "Parsed data automatically extracted by AI from your uploaded CV.",
  selectResume: "Select CV:",
  loadingProfiles: "Loading profiles…",
  listErrorTitle: "Your profiles didn't load",
  listErrorFallback: "Failed to load resume profiles",
  emptyTitle: "No ready CV found",
  emptyDescription:
    "We couldn't find a successfully processed resume. Upload a resume first.",
  goToResumes: "Go to Resumes",
  sectionsLabel: "Resume profile sections",
  tabs: {
    personal: "Personal Info",
    experiences: "Work Experience",
    projects: "Projects",
    skills: "Skills",
    certifications: "Certifications",
  },
  parsing: "Parsing CV details…",
  detailsErrorTitle: "Profile details didn't load",
  detailsErrorFallback: "Failed to load profile details",
  detailsUnavailable: "Parsed profile details are unavailable.",
  about: "About",
  noSummary: "No summary provided.",
  /** File the profile was parsed from. */
  source: (fileName: string) => `Source: ${fileName}`,
  workHistory: "Work History",
  noExperiences: "No work experiences found",
  technicalProjects: "Technical Projects",
  noProjects: "No projects found",
  professionalSkills: "Professional Skills",
  noSkills: "No skills found",
  certificationsTitle: "Certifications & Licenses",
  noCertifications: "No certifications found",
};

export type ProfileMessages = typeof profile;
