-- Spaced repetition of the study flashcards, per user, review item and card
-- field ('auto', 'definition', 'example', 'trade_off'). New table only:
-- existing rows are untouched.

-- CreateTable
CREATE TABLE "flashcard_reviews" (
    "id" TEXT NOT NULL,
    "user_id" INTEGER NOT NULL,
    "review_item_id" TEXT NOT NULL,
    "field" TEXT NOT NULL,
    "interval_days" INTEGER NOT NULL,
    "due_at" TIMESTAMP(3) NOT NULL,
    "last_reviewed_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "flashcard_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "flashcard_reviews_user_id_review_item_id_field_key" ON "flashcard_reviews"("user_id", "review_item_id", "field");

-- CreateIndex
CREATE INDEX "flashcard_reviews_review_item_id_idx" ON "flashcard_reviews"("review_item_id");

-- CreateIndex
CREATE INDEX "flashcard_reviews_user_id_due_at_idx" ON "flashcard_reviews"("user_id", "due_at");

-- AddForeignKey
ALTER TABLE "flashcard_reviews" ADD CONSTRAINT "flashcard_reviews_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "flashcard_reviews" ADD CONSTRAINT "flashcard_reviews_review_item_id_fkey" FOREIGN KEY ("review_item_id") REFERENCES "review_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
