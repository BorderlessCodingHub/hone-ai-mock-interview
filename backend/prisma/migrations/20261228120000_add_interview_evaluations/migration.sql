-- Structured evaluation of each finished interview (answer-habit rubric,
-- answered/skipped counts) and the topics it covered, tagged with a theme from
-- the fixed THEMES list. New tables only: existing rows are untouched.

-- CreateEnum
CREATE TYPE "TopicOutcome" AS ENUM ('covered', 'partial', 'missed', 'skipped');

-- CreateTable
CREATE TABLE "interview_evaluations" (
    "id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "user_id" INTEGER NOT NULL,
    "level" "InterviewLevel" NOT NULL,
    "rubric" JSONB NOT NULL,
    "questions_answered" INTEGER NOT NULL,
    "questions_skipped" INTEGER NOT NULL,
    "ended_early" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "interview_evaluations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interview_topic_outcomes" (
    "id" TEXT NOT NULL,
    "evaluation_id" TEXT NOT NULL,
    "user_id" INTEGER NOT NULL,
    "theme" TEXT NOT NULL,
    "topic_label" TEXT NOT NULL,
    "outcome" "TopicOutcome" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "interview_topic_outcomes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "interview_evaluations_session_id_key" ON "interview_evaluations"("session_id");

-- CreateIndex
CREATE INDEX "interview_evaluations_user_id_level_idx" ON "interview_evaluations"("user_id", "level");

-- CreateIndex
CREATE INDEX "interview_topic_outcomes_evaluation_id_idx" ON "interview_topic_outcomes"("evaluation_id");

-- CreateIndex
CREATE INDEX "interview_topic_outcomes_user_id_theme_idx" ON "interview_topic_outcomes"("user_id", "theme");

-- AddForeignKey
ALTER TABLE "interview_evaluations" ADD CONSTRAINT "interview_evaluations_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "interview_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interview_evaluations" ADD CONSTRAINT "interview_evaluations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interview_topic_outcomes" ADD CONSTRAINT "interview_topic_outcomes_evaluation_id_fkey" FOREIGN KEY ("evaluation_id") REFERENCES "interview_evaluations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interview_topic_outcomes" ADD CONSTRAINT "interview_topic_outcomes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
