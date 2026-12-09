-- Idempotent interview turns: the client sends a turn id with each turn and
-- both messages of the turn (candidate + interviewer) store it. A resend of
-- the same turn replays the stored reply instead of running it again.
-- Existing rows keep a NULL turn id; NULLs never collide in a unique index.

-- AlterTable
ALTER TABLE "interview_messages" ADD COLUMN "turn_id" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "interview_messages_session_id_turn_id_role_key" ON "interview_messages"("session_id", "turn_id", "role");
