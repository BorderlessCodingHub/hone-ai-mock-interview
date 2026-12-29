-- The weekly interview goal a user sets on the dashboard. Nullable: existing
-- users keep null until they choose one.

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "weekly_goal" INTEGER;
