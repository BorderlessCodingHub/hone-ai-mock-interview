-- Repeat / skip / end-early candidate actions during an interview.
-- Existing rows stay valid: past messages are answers and no past session
-- ended early.

-- CreateEnum
CREATE TYPE "MessageKind" AS ENUM ('answer', 'repeat', 'skip', 'end');

-- AlterTable
ALTER TABLE "interview_messages" ADD COLUMN "kind" "MessageKind" NOT NULL DEFAULT 'answer';

-- AlterTable
ALTER TABLE "interview_sessions" ADD COLUMN "ended_early" BOOLEAN NOT NULL DEFAULT false;
