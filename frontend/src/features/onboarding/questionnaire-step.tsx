"use client";

import { useId, type KeyboardEvent } from "react";
import {
  Award,
  CalendarClock,
  CalendarDays,
  Check,
  Cloud,
  Crown,
  Database,
  Dumbbell,
  Globe,
  GraduationCap,
  Hourglass,
  Layers,
  Monitor,
  Repeat,
  Rocket,
  Server,
  SignalHigh,
  SignalLow,
  SignalMedium,
  Smartphone,
  Sparkles,
  TrendingUp,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { cn } from "@/lib/utils";

import { StaggerItem } from "./first-run-motion";
import { theme } from "./first-run-theme";
import { StepIllustration } from "./step-illustration";
import {
  CONFIDENCE_OPTIONS,
  GOAL_OPTIONS,
  LANGUAGE_OPTIONS,
  ROLE_OPTIONS,
  SENIORITY_OPTIONS,
  STACK_OPTIONS,
  TIMING_OPTIONS,
  toggleStack,
  type QuestionnaireAnswers,
  type QuestionStep,
} from "./lib/questionnaire";

export const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2";

/** Icons for the option cards; stack chips are text only. */
export const OPTION_ICONS: Record<string, LucideIcon> = {
  frontend: Monitor,
  backend: Server,
  fullstack: Layers,
  mobile: Smartphone,
  data: Database,
  devops: Cloud,
  other: Sparkles,
  junior: GraduationCap,
  mid: TrendingUp,
  senior: Award,
  staff: Crown,
  firstJob: Rocket,
  switchCompany: Repeat,
  promotion: TrendingUp,
  abroad: Globe,
  sharpen: Dumbbell,
  week: Zap,
  month: CalendarDays,
  quarter: CalendarClock,
  none: Hourglass,
  low: SignalLow,
  medium: SignalMedium,
  high: SignalHigh,
};

/** Short badge for the language cards (no flag emoji: they vary by OS). */
const LANGUAGE_BADGE = { pt: "PT", en: "EN" } as const;

type OptionCardProps = {
  id: string;
  label: string;
  hint?: string;
  icon?: LucideIcon;
  badge?: string;
  selected: boolean;
  /** Two-column grid: tighter, no check mark (the border shows it). */
  compact?: boolean;
  tabIndex: number;
  onSelect: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
};

function OptionCard({
  id,
  label,
  hint,
  icon: Icon,
  badge,
  selected,
  compact = false,
  tabIndex,
  onSelect,
  onKeyDown,
}: OptionCardProps) {
  return (
    <button
      id={id}
      type="button"
      role="radio"
      aria-checked={selected}
      tabIndex={tabIndex}
      onClick={onSelect}
      onKeyDown={onKeyDown}
      className={cn(
        "flex h-full min-h-16 w-full cursor-pointer items-center gap-3.5 rounded-2xl border-2 px-4 py-3 text-left transition-[border-color,background-color,box-shadow,transform] duration-100 active:scale-[0.97]",
        FOCUS_RING,
        theme.option,
        compact && "min-h-15 gap-3 px-3 py-2.5",
        selected && theme.optionSelected,
      )}
    >
      {(Icon || badge) && (
        <span
          aria-hidden="true"
          className={cn(
            "inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold transition-colors",
            selected ? theme.optionIconSelected : theme.optionIcon,
          )}
        >
          {Icon ? <Icon className="size-5" /> : badge}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="manrope block text-base leading-snug font-semibold">
          {label}
        </span>
        {hint && (
          <span
            className={cn(
              "manrope mt-0.5 block text-[13px] leading-snug",
              theme.optionHint,
            )}
          >
            {hint}
          </span>
        )}
      </span>
      {!compact && (
        <span
          aria-hidden="true"
          className={cn(
            "inline-flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
            selected ? theme.optionCheckSelected : theme.optionCheck,
          )}
        >
          {selected && <Check className="size-3.5" strokeWidth={3} />}
        </span>
      )}
    </button>
  );
}

/**
 * A radio group of option cards: arrows move and select (roving tab
 * index), like native radios.
 */
function OptionGroup<T extends string>({
  labelledBy,
  options,
  value,
  labels,
  hints,
  badges,
  onChange,
  columns = 1,
}: {
  labelledBy: string;
  options: readonly T[];
  value: T | undefined;
  labels: Record<T, string>;
  hints?: Record<T, string>;
  badges?: Record<T, string>;
  onChange: (value: T) => void;
  columns?: 1 | 2;
}) {
  const groupId = useId();
  const focusIndex = Math.max(0, value ? options.indexOf(value) : 0);

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, i: number) {
    const keys: Record<string, number> = {
      ArrowDown: 1,
      ArrowRight: 1,
      ArrowUp: -1,
      ArrowLeft: -1,
    };
    const step = keys[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const next = (i + step + options.length) % options.length;
    onChange(options[next]);
    document.getElementById(`${groupId}-${next}`)?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      className={cn(
        "grid gap-2.5",
        columns === 2 && "grid-cols-1 min-[380px]:grid-cols-2",
      )}
    >
      {options.map((option, i) => (
        <StaggerItem key={option} className="h-full">
          <OptionCard
            compact={columns === 2}
            id={`${groupId}-${i}`}
            label={labels[option]}
            hint={hints?.[option]}
            icon={badges ? undefined : OPTION_ICONS[option]}
            badge={badges?.[option]}
            selected={value === option}
            tabIndex={i === focusIndex ? 0 : -1}
            onSelect={() => onChange(option)}
            onKeyDown={(event) => handleKeyDown(event, i)}
          />
        </StaggerItem>
      ))}
    </div>
  );
}

function StackChips({
  labelledBy,
  value,
  labels,
  onChange,
}: {
  labelledBy: string;
  value: QuestionnaireAnswers["stack"];
  labels: Record<(typeof STACK_OPTIONS)[number], string>;
  onChange: (value: QuestionnaireAnswers["stack"]) => void;
}) {
  const selected = new Set(value ?? []);
  return (
    <div
      role="group"
      aria-labelledby={labelledBy}
      className="flex flex-wrap gap-2"
    >
      {STACK_OPTIONS.map((option) => {
        const isOn = selected.has(option);
        return (
          <button
            key={option}
            type="button"
            aria-pressed={isOn}
            onClick={() => onChange(toggleStack(value, option))}
            className={cn(
              "manrope inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border-2 px-4 text-[15px] font-semibold transition-[border-color,background-color,transform] duration-100 active:scale-[0.95]",
              FOCUS_RING,
              theme.chip,
              isOn && theme.chipSelected,
            )}
          >
            {isOn && (
              <Check className="size-4" strokeWidth={3} aria-hidden="true" />
            )}
            {labels[option]}
          </button>
        );
      })}
    </div>
  );
}

/** One question: its headline and its options. */
export function QuestionnaireStep({
  step,
  answers,
  onChange,
  headingId,
}: {
  step: QuestionStep;
  answers: QuestionnaireAnswers;
  onChange: (answers: QuestionnaireAnswers) => void;
  headingId: string;
}) {
  const { t } = useAppLocale();
  const copy = t.onboarding.quiz;
  const confidenceId = useId();

  // The picked answer's icon takes over the scene's tile.
  const picked: string | undefined =
    step === "stack"
      ? answers.stack?.at(-1)
      : step === "language"
        ? answers.confidence
        : answers[step];
  const heading = (title: string, subtitle: string) => (
    <StaggerItem className="mb-6">
      <StepIllustration
        kind={step}
        activeIcon={picked ? OPTION_ICONS[picked] : undefined}
        activeKey={picked}
      />
      <h1
        id={headingId}
        tabIndex={-1}
        className={cn("text-balance outline-none", theme.title)}
      >
        {title}
      </h1>
      <p
        className={cn(
          "manrope mt-2 text-[15px] leading-relaxed text-pretty",
          theme.subtitle,
        )}
      >
        {subtitle}
      </p>
    </StaggerItem>
  );

  switch (step) {
    case "role":
      return (
        <>
          {heading(copy.role.title, copy.role.subtitle)}
          <OptionGroup
            labelledBy={headingId}
            options={ROLE_OPTIONS}
            columns={2}
            value={answers.role}
            labels={copy.role.options}
            onChange={(role) => onChange({ ...answers, role })}
          />
        </>
      );
    case "seniority":
      return (
        <>
          {heading(copy.seniority.title, copy.seniority.subtitle)}
          <OptionGroup
            labelledBy={headingId}
            options={SENIORITY_OPTIONS}
            value={answers.seniority}
            labels={copy.seniority.options}
            hints={copy.seniority.hints}
            onChange={(seniority) => onChange({ ...answers, seniority })}
          />
        </>
      );
    case "stack":
      return (
        <>
          {heading(copy.stack.title, copy.stack.subtitle)}
          <StaggerItem>
            <p
              className={cn(
                "manrope -mt-3 mb-4 text-xs font-semibold tracking-wide uppercase",
                theme.multiHint,
              )}
            >
              {copy.multiHint}
            </p>
            <StackChips
              labelledBy={headingId}
              value={answers.stack}
              labels={copy.stack.options}
              onChange={(stack) => onChange({ ...answers, stack })}
            />
          </StaggerItem>
        </>
      );
    case "goal":
      return (
        <>
          {heading(copy.goal.title, copy.goal.subtitle)}
          <OptionGroup
            labelledBy={headingId}
            options={GOAL_OPTIONS}
            value={answers.goal}
            labels={copy.goal.options}
            onChange={(goal) => onChange({ ...answers, goal })}
          />
        </>
      );
    case "timing":
      return (
        <>
          {heading(copy.timing.title, copy.timing.subtitle)}
          <OptionGroup
            labelledBy={headingId}
            options={TIMING_OPTIONS}
            value={answers.timing}
            labels={copy.timing.options}
            onChange={(timing) => onChange({ ...answers, timing })}
          />
        </>
      );
    case "language":
      return (
        <>
          {heading(copy.language.title, copy.language.subtitle)}
          <OptionGroup
            labelledBy={headingId}
            options={LANGUAGE_OPTIONS}
            value={answers.language}
            labels={copy.language.options}
            badges={LANGUAGE_BADGE}
            columns={2}
            onChange={(language) => onChange({ ...answers, language })}
          />
          <StaggerItem>
            <h2
              id={confidenceId}
              className={cn(
                "manrope mt-7 mb-3 text-base leading-snug",
                theme.groupTitle,
              )}
            >
              {copy.language.confidenceTitle}
            </h2>
          </StaggerItem>
          <OptionGroup
            labelledBy={confidenceId}
            options={CONFIDENCE_OPTIONS}
            value={answers.confidence}
            labels={copy.language.confidence}
            onChange={(confidence) => onChange({ ...answers, confidence })}
          />
        </>
      );
  }
}
