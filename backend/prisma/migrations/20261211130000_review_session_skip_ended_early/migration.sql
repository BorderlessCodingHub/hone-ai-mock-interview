-- Repeat / skip / end-early actions in study (review) sessions.
-- Existing rows stay valid: no past item was skipped and no past session
-- ended early. The kind (and turn id) of each study turn lives in the
-- item's `turns` JSON, so turns need no new column.

-- AlterTable
ALTER TABLE "review_sessions" ADD COLUMN "ended_early" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "review_session_items" ADD COLUMN "skipped" BOOLEAN NOT NULL DEFAULT false;
