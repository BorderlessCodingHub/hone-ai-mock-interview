/**
 * Look of the first-run flow ("Illustrated"): a bright warm surface, an
 * animated icon scene at the top of every step, rounded bold type and
 * chunky cards with a soft 3D edge. Playful, still in the landing palette.
 * Every class the flow's screens use lives here, so a restyle touches this
 * file and not the flow's logic.
 */
export const theme = {
  /** The full-screen layer behind every screen. */
  surface: "bg-surface-elevated text-text-strong",
  /** Mint and sand light at the top of the screen. */
  glow: "bg-[radial-gradient(70%_50%_at_20%_0%,var(--accent)_0%,transparent_70%),radial-gradient(60%_45%_at_90%_5%,var(--secondary)_0%,transparent_70%)]",

  header: "text-text-strong",
  iconButton:
    "bg-muted text-text-strong hover:bg-secondary focus-visible:ring-primary focus-visible:ring-offset-surface-elevated",
  progressTrack: "bg-muted",
  progressFill:
    "bg-[linear-gradient(90deg,var(--primary)_0%,var(--primary-strong)_100%)]",
  stepCount: "text-center text-primary-strong",

  title:
    "manrope text-center text-[1.75rem] leading-[1.15] font-extrabold tracking-[-0.025em] sm:text-[2.25rem]",
  subtitle: "text-center text-text-muted",
  groupTitle: "text-text-strong font-bold",
  multiHint: "text-center text-text-muted",

  option:
    "border-secondary bg-surface-elevated text-text-strong shadow-[0_3px_0_0_var(--secondary)] hover:border-primary/50 focus-visible:ring-primary focus-visible:ring-offset-surface-elevated rounded-[1.25rem]",
  optionSelected: "border-primary bg-accent shadow-[0_3px_0_0_var(--primary)]",
  optionIcon: "bg-muted text-primary-strong",
  optionIconSelected: "bg-primary text-primary-foreground",
  optionHint: "text-text-muted",
  optionCheck: "border-secondary bg-surface-elevated",
  optionCheckSelected: "border-primary bg-primary text-primary-foreground",

  chip: "border-secondary bg-surface-elevated text-text-strong shadow-[0_3px_0_0_var(--secondary)] hover:border-primary/50 focus-visible:ring-primary focus-visible:ring-offset-surface-elevated",
  chipSelected:
    "border-primary bg-primary text-primary-foreground shadow-[0_3px_0_0_var(--primary-strong)]",

  footer: "bg-surface-elevated/90 backdrop-blur-sm",
  /** Fade above the footer, hinting that the screen scrolls. */
  footerFade: "from-surface-elevated",
  primaryButton:
    "bg-primary-strong text-primary-foreground shadow-[0_4px_0_0_color-mix(in_oklab,var(--primary-strong)_70%,black)] hover:bg-primary-strong/90 disabled:bg-muted disabled:text-text-muted disabled:shadow-none focus-visible:ring-primary focus-visible:ring-offset-surface-elevated",
  secondaryButton:
    "text-text-strong hover:bg-muted focus-visible:ring-primary focus-visible:ring-offset-surface-elevated",

  /** The animated icon scene at the top of each step. */
  illustration: {
    blob: "bg-accent",
    glow: "bg-secondary",
    tile: "bg-primary-strong text-primary-foreground shadow-[0_6px_0_0_color-mix(in_oklab,var(--primary-strong)_70%,black),0_18px_30px_-12px_rgba(7,99,81,0.6)]",
    badge:
      "bg-surface-elevated text-primary-strong shadow-[0_2px_0_0_var(--secondary),0_10px_20px_-10px_rgba(23,19,17,0.25)] ring-1 ring-secondary",
  },

  plan: {
    eyebrow: "text-center text-primary-strong",
    card: "border-secondary bg-surface-elevated shadow-[0_3px_0_0_var(--secondary)]",
    divider: "divide-secondary",
    icon: "bg-accent text-primary-strong",
    label: "text-text-muted",
    value: "text-text-strong",
    chip: "bg-accent text-primary-strong",
    note: "text-primary-strong",
  },

  stories: {
    /** Play STORIES_BACKGROUND_VIDEO behind the stories (surface = fallback). */
    backgroundVideo: true,
    surface:
      "bg-[radial-gradient(80%_45%_at_15%_10%,var(--accent)_0%,transparent_70%),radial-gradient(70%_40%_at_90%_35%,var(--secondary)_0%,transparent_70%),var(--surface-elevated)] text-text-strong",
    segmentTrack: "bg-secondary",
    segmentFill: "bg-primary",
    iconButton:
      "bg-muted text-text-strong hover:bg-secondary focus-visible:ring-primary focus-visible:ring-offset-surface-elevated",
    phone: "",
    phoneBezel: "shadow-[0_32px_64px_-30px_rgba(7,99,81,0.55)]",
    screenBackdrop: "bg-paper-white",
    heroCard:
      "bg-accent shadow-[0_32px_64px_-30px_rgba(7,99,81,0.55)] ring-1 ring-black/5",
    title:
      "manrope text-[1.625rem] leading-[1.15] font-extrabold tracking-[-0.025em]",
    body: "text-text-muted",
    hint: "text-text-muted",
    sticker:
      "bg-surface-elevated text-primary-strong shadow-[0_3px_0_0_var(--secondary),0_12px_24px_-12px_rgba(23,19,17,0.3)] ring-1 ring-secondary",
    cta: "bg-primary-strong text-primary-foreground shadow-[0_4px_0_0_color-mix(in_oklab,var(--primary-strong)_70%,black)] hover:bg-primary-strong/90 focus-visible:ring-primary focus-visible:ring-offset-surface-elevated",
    ctaSecondary:
      "text-text-strong underline-offset-4 hover:underline focus-visible:ring-primary",
  },
} as const;
