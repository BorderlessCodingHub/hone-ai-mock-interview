-- Review items get the theme (fixed THEMES list) of their gap. Nullable:
-- items created before themes existed keep null until a reclassification.

-- AlterTable
ALTER TABLE "review_items" ADD COLUMN     "theme" TEXT;
