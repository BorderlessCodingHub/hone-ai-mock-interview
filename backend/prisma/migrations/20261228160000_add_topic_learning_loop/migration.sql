-- The per-topic learning loop: a review item points at the weak answer it
-- came from, a weak answer keeps the structure of a stronger answer, the
-- study roadmap keeps the user's own argument and a practice item keeps the
-- original interview question. Only nullable columns or columns with a
-- default are added: existing rows are untouched.

-- AlterTable
ALTER TABLE "review_items" ADD COLUMN     "source_question" TEXT,
ADD COLUMN     "weak_answer_id" TEXT;

-- AlterTable
ALTER TABLE "review_session_items" ADD COLUMN     "original_question" TEXT;

-- AlterTable
ALTER TABLE "study_roadmap_progress" ADD COLUMN     "argument_direct" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "argument_evidence" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "argument_trade_off" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "argument_when_not" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "weak_answers" ADD COLUMN     "stronger_answer" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateIndex
CREATE INDEX "review_items_weak_answer_id_idx" ON "review_items"("weak_answer_id");

-- AddForeignKey
ALTER TABLE "review_items" ADD CONSTRAINT "review_items_weak_answer_id_fkey" FOREIGN KEY ("weak_answer_id") REFERENCES "weak_answers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
