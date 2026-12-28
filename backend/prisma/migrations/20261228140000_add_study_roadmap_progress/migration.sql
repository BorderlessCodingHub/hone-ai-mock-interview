-- The study roadmap of a review item, per user: the five step flags and the
-- three notes, so they follow the user across devices. New table only:
-- existing rows are untouched.

-- CreateTable
CREATE TABLE "study_roadmap_progress" (
    "id" TEXT NOT NULL,
    "user_id" INTEGER NOT NULL,
    "review_item_id" TEXT NOT NULL,
    "watch_done" BOOLEAN NOT NULL DEFAULT false,
    "understand_done" BOOLEAN NOT NULL DEFAULT false,
    "notes_done" BOOLEAN NOT NULL DEFAULT false,
    "alone_done" BOOLEAN NOT NULL DEFAULT false,
    "practice_done" BOOLEAN NOT NULL DEFAULT false,
    "definition_note" TEXT NOT NULL DEFAULT '',
    "example_note" TEXT NOT NULL DEFAULT '',
    "trade_off_note" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "study_roadmap_progress_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "study_roadmap_progress_user_id_review_item_id_key" ON "study_roadmap_progress"("user_id", "review_item_id");

-- CreateIndex
CREATE INDEX "study_roadmap_progress_review_item_id_idx" ON "study_roadmap_progress"("review_item_id");

-- AddForeignKey
ALTER TABLE "study_roadmap_progress" ADD CONSTRAINT "study_roadmap_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "study_roadmap_progress" ADD CONSTRAINT "study_roadmap_progress_review_item_id_fkey" FOREIGN KEY ("review_item_id") REFERENCES "review_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
