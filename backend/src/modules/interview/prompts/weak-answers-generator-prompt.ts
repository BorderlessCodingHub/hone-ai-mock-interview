import { CANDIDATE_ACTION_MARKERS_RULE } from "@/modules/interview/constants/candidate-actions";
import { buildJobDescriptionBlock } from "@/modules/interview/prompts/interviewer-system-prompt";
import { REVIEW_LEVEL_BAR } from "@/modules/interview/prompts/review-items-generator-prompt";
import type { InterviewLevel } from "@/modules/interview/validations/interview-schemas";
import { resumeToMarkdown } from "@/modules/resumes/format/resume-to-markdown";
import type { StructuredSummary } from "@/modules/resumes/validations/resume-schemas";
import {
  buildInterviewLocalePromptBlock,
  type InterviewLocale,
} from "@/shared/interview-locale/interview-locale";

export const PERSONA_SECTION_HEADER = "## Role";
export const TRANSCRIPT_SECTION_HEADER = "## Interview transcript";
export const CANDIDATE_RESUME_SECTION_HEADER = "## Candidate résumé";
export const LEVEL_SECTION_HEADER = "## Interview level";
export const INSTRUCTIONS_SECTION_HEADER = "## Instructions";
export const STRONGER_ANSWER_SECTION_HEADER = "## Stronger answer";

/**
 * What a stronger answer must show at each level, on top of the level bar.
 * The structure is the same for every level; only the depth changes.
 */
export const STRONGER_ANSWER_LEVEL_FOCUS: Record<InterviewLevel, string> = {
  entry:
    "Entry level: clear, correct fundamentals explained simply, with a small concrete example. Do not ask for architecture or scale the level does not expect.",
  mid: "Mid level: autonomy (what the candidate decided and did on their own), edge cases and the reason behind each choice.",
  senior:
    "Senior level: architecture and trade-offs, risks and failure modes, and the business or team impact of the decision.",
};

export type BuildWeakAnswersGeneratorPromptParams = {
  transcript: string;
  structuredSummary: StructuredSummary;
  jobDescription?: string | null;
  /** Optional so older callers keep working; defaults to "mid" / "en". */
  level?: InterviewLevel;
  interviewLocale?: InterviewLocale;
};

function buildPersonaBlock(): string {
  return `${PERSONA_SECTION_HEADER}
You are a Tech Lead grading each answer a candidate gave during a mock interview.
Evaluate every question the interviewer asked and the answer the candidate gave for it.`;
}

function buildLevelBlock(level: InterviewLevel): string {
  return `${LEVEL_SECTION_HEADER}
${level} — ${REVIEW_LEVEL_BAR[level]}`;
}

function buildStrongerAnswerBlock(level: InterviewLevel): string {
  return `${STRONGER_ANSWER_SECTION_HEADER}
For each emitted item, strongerAnswer is the STRUCTURE of a stronger answer to that same question, as 3 to 5 short bullets — guidance the candidate can follow, never a script to memorize.
- Follow this order, one bullet per step that applies: direct answer → evidence and impact → trade-off → technical depth.
- Phrase every bullet as an instruction to the candidate, starting with a verb: "Start by saying…", "Bring an example of…", "Name the trade-off…", "Go one level deeper into…".
- Each bullet is one sentence, at most 25 words, plain text, no markdown, no numbering.
- ${STRONGER_ANSWER_LEVEL_FOCUS[level]}
- Ground the evidence bullet ONLY in the candidate's résumé and in what they said in the transcript. Never invent an employer, project, metric or experience they do not have.
- When the résumé and the transcript have no fitting experience, describe the kind of example to bring instead (e.g. "Bring a small example, such as a side project where you…"), without claiming they did it.`;
}

function buildInstructionsBlock(hasJobDescription: boolean): string {
  const targetRoleClause = hasJobDescription
    ? "\n- When a target role is provided, weigh correctness and depth against those job requirements."
    : "";

  return `${INSTRUCTIONS_SECTION_HEADER}
For every interviewer question paired with a candidate answer in the transcript, evaluate the answer as one of:
- "incorrect": the answer is factually wrong or misses the point of the question.
- "incomplete": the answer is on the right track but leaves out important parts.
- "insufficient": the answer is too shallow, vague, or unsupported to demonstrate competence.
- "satisfactory": the answer adequately demonstrates the candidate's knowledge.

Judge each answer against the interview level bar above.

Only emit an item in the output for answers evaluated as "incorrect", "incomplete", or "insufficient".
Do not emit items for "satisfactory" answers.

${CANDIDATE_ACTION_MARKERS_RULE}
Never emit an item for a skipped question, a repeat request, or the early-end marker: they are not answers, so there is nothing to evaluate.

For each emitted item, include:
- question: the interviewer's question, verbatim from the transcript (never translated).
- userAnswer: the candidate's answer, verbatim from the transcript (never translated).
- evaluation: one of "incorrect", "incomplete", or "insufficient".
- feedback: specific, actionable guidance on what the candidate should study or improve.
- topic: a short category label for the underlying skill or knowledge area (e.g. "system design", "TypeScript generics").
- priority: "low", "medium", or "high" review priority based on how critical the gap is for the role.
- strongerAnswer: the stronger-answer bullets described below.
The language rule below applies to feedback, topic and strongerAnswer; field names stay English.${targetRoleClause}`;
}

export function buildWeakAnswersGeneratorPrompt(
  params: BuildWeakAnswersGeneratorPromptParams,
): string {
  const level = params.level ?? "mid";
  const interviewLocale = params.interviewLocale ?? "en";
  const hasJobDescription = Boolean(params.jobDescription);
  const sections = [
    buildPersonaBlock(),
    `${TRANSCRIPT_SECTION_HEADER}
${params.transcript}`,
    `${CANDIDATE_RESUME_SECTION_HEADER}
${resumeToMarkdown(params.structuredSummary)}`,
  ];

  if (params.jobDescription) {
    sections.push(buildJobDescriptionBlock(params.jobDescription));
  }

  sections.push(
    buildLevelBlock(level),
    buildInstructionsBlock(hasJobDescription),
    buildStrongerAnswerBlock(level),
    buildInterviewLocalePromptBlock(interviewLocale),
  );

  return sections.join("\n\n");
}
