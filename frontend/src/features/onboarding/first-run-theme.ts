/**
 * Look of the first-run flow ("Calm cards"): warm off-white surfaces, the
 * landing's serif headlines, white option cards with mint icon tiles and a
 * teal pill. Every class the flow's screens use lives here, so a restyle
 * touches this file and not the flow's logic.
 */
export const theme = {
  /** The full-screen layer behind every screen. */
  surface: "bg-surface-soft text-text-strong",
  /** Soft wash at the top of the screen. */
  glow: "bg-[radial-gradient(120%_60%_at_50%_0%,var(--accent)_0%,transparent_70%)]",

  header: "text-text-strong",
  iconButton:
    "text-text-strong hover:bg-secondary focus-visible:ring-primary focus-visible:ring-offset-surface-soft",
  progressTrack: "bg-secondary",
  progressFill: "bg-primary",
  stepCount: "text-text-muted",

  title:
    "instrument-serif text-[2rem] leading-[1.1] tracking-[-0.02em] font-normal sm:text-[2.5rem]",
  subtitle: "text-text-muted",
  groupTitle: "text-text-strong font-semibold",
  multiHint: "text-text-muted",

  option:
    "border-secondary bg-surface-elevated text-text-strong shadow-[0_1px_2px_rgba(23,19,17,0.04)] hover:border-primary/40 focus-visible:ring-primary focus-visible:ring-offset-surface-soft",
  optionSelected:
    "border-primary bg-surface-elevated shadow-[0_10px_30px_-18px_rgba(11,139,115,0.55)]",
  optionIcon: "bg-accent text-primary-strong",
  optionIconSelected: "bg-primary text-primary-foreground",
  optionHint: "text-text-muted",
  optionCheck: "border-secondary bg-surface-elevated",
  optionCheckSelected: "border-primary bg-primary text-primary-foreground",

  chip: "border-secondary bg-surface-elevated text-text-strong hover:border-primary/40 focus-visible:ring-primary focus-visible:ring-offset-surface-soft",
  chipSelected: "border-primary bg-accent text-primary-strong",

  footer: "bg-surface-soft/90 backdrop-blur-sm",
  /** Fade above the footer, hinting that the screen scrolls. */
  footerFade: "from-surface-soft",
  primaryButton:
    "bg-primary-strong text-primary-foreground hover:bg-surface-inverse disabled:bg-secondary disabled:text-text-muted focus-visible:ring-primary focus-visible:ring-offset-surface-soft",
  secondaryButton:
    "text-text-strong hover:bg-secondary focus-visible:ring-primary focus-visible:ring-offset-surface-soft",

  plan: {
    eyebrow: "text-primary-strong",
    card: "border-secondary bg-surface-elevated",
    divider: "divide-secondary",
    icon: "bg-accent text-primary-strong",
    label: "text-text-muted",
    value: "text-text-strong",
    chip: "bg-muted text-text-strong",
    note: "text-primary-strong",
  },

  stories: {
    /** Play STORIES_BACKGROUND_VIDEO behind the stories (surface = fallback). */
    backgroundVideo: true,
    surface:
      "bg-[linear-gradient(180deg,var(--accent)_0%,var(--surface-soft)_55%,var(--secondary)_100%)] text-text-strong",
    segmentTrack: "bg-text-strong/15",
    segmentFill: "bg-primary-strong",
    iconButton:
      "text-text-strong hover:bg-text-strong/10 focus-visible:ring-primary focus-visible:ring-offset-surface-soft",
    phone: "",
    phoneBezel: "shadow-[0_40px_80px_-28px_rgba(7,99,81,0.45)]",
    screenBackdrop: "bg-surface-inverse",
    title:
      "instrument-serif text-[1.875rem] leading-[1.1] tracking-[-0.02em] font-normal",
    body: "text-text-muted",
    hint: "text-text-muted",
    cta: "bg-primary-strong text-primary-foreground hover:bg-surface-inverse focus-visible:ring-primary focus-visible:ring-offset-surface-soft",
    ctaSecondary:
      "text-text-strong underline-offset-4 hover:underline focus-visible:ring-primary",
  },
} as const;
