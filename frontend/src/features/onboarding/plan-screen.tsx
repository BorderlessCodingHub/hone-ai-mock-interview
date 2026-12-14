"use client";

import type { ReactNode } from "react";
import {
  CalendarDays,
  Code2,
  FileUp,
  Languages,
  Target,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { cn } from "@/lib/utils";

import { StaggerItem } from "./first-run-motion";
import { theme } from "./first-run-theme";
import { OPTION_ICONS } from "./questionnaire-step";
import { StepIllustration } from "./step-illustration";
import type { Plan } from "./lib/questionnaire";

function PlanRow({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
}) {
  return (
    <li className="flex gap-3.5 px-4 py-3.5">
      <span
        aria-hidden="true"
        className={cn(
          "inline-flex size-9 shrink-0 items-center justify-center rounded-xl",
          theme.plan.icon,
        )}
      >
        <Icon className="size-[18px]" />
      </span>
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "manrope text-xs font-semibold tracking-wide uppercase",
            theme.plan.label,
          )}
        >
          {label}
        </p>
        <div
          className={cn(
            "manrope mt-0.5 text-[15px] leading-snug font-semibold",
            theme.plan.value,
          )}
        >
          {children}
        </div>
      </div>
    </li>
  );
}

/** "Your plan": what the answers change, with the next steps below it. */
export function PlanScreen({
  plan,
  name,
  headingId,
  needsResume = false,
}: {
  plan: Plan;
  name?: string;
  headingId: string;
  /** No resume uploaded yet: the first step is to upload one. */
  needsResume?: boolean;
}) {
  const { t } = useAppLocale();
  const quiz = t.onboarding.quiz;
  const copy = t.onboarding.plan;
  const firstName = name?.trim().split(/\s+/)[0];

  const focus =
    plan.seniority && plan.role
      ? copy.focus(
          quiz.seniority.options[plan.seniority],
          quiz.role.options[plan.role],
        )
      : copy.focusAny;

  return (
    <>
      <StaggerItem className="mb-6">
        <StepIllustration kind="plan" />
        <p
          className={cn(
            "manrope text-sm font-semibold tracking-wide uppercase",
            theme.plan.eyebrow,
          )}
        >
          {copy.eyebrow}
        </p>
        <h1
          id={headingId}
          tabIndex={-1}
          className={cn("mt-2 text-balance outline-none", theme.title)}
        >
          {firstName ? copy.title(firstName) : copy.titleNoName}
        </h1>
        <p
          className={cn(
            "manrope mt-2 text-[15px] leading-relaxed text-pretty",
            theme.subtitle,
          )}
        >
          {copy.subtitle}
        </p>
      </StaggerItem>

      <StaggerItem>
        <ul
          className={cn(
            "divide-y overflow-hidden rounded-3xl border-2",
            theme.plan.card,
            theme.plan.divider,
          )}
        >
          {needsResume && (
            <PlanRow icon={FileUp} label={copy.firstStepLabel}>
              {copy.firstStep}
            </PlanRow>
          )}
          <PlanRow icon={Target} label={copy.focusLabel}>
            {focus}
          </PlanRow>
          {plan.level && (
            <PlanRow icon={TrendingUp} label={copy.levelLabel}>
              {t.practice.levels[plan.level]}
            </PlanRow>
          )}
          <PlanRow icon={CalendarDays} label={copy.rhythmLabel}>
            {copy.rhythm[plan.rhythm]}
          </PlanRow>
          {plan.language && (
            <PlanRow icon={Languages} label={copy.languageLabel}>
              {quiz.language.options[plan.language]}
              {plan.warmUp && (
                <span
                  className={cn(
                    "mt-0.5 block text-[13px] font-medium",
                    theme.plan.note,
                  )}
                >
                  {copy.warmUp}
                </span>
              )}
            </PlanRow>
          )}
          {plan.stack.length > 0 && (
            <PlanRow icon={Code2} label={copy.stackLabel}>
              <span className="mt-1 flex flex-wrap gap-1.5">
                {plan.stack.map((item) => (
                  <span
                    key={item}
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[13px] font-semibold",
                      theme.plan.chip,
                    )}
                  >
                    {quiz.stack.options[item]}
                  </span>
                ))}
              </span>
            </PlanRow>
          )}
          {plan.goal && (
            <PlanRow icon={OPTION_ICONS[plan.goal]} label={copy.goalLabel}>
              {quiz.goal.options[plan.goal]}
            </PlanRow>
          )}
        </ul>
      </StaggerItem>
    </>
  );
}
