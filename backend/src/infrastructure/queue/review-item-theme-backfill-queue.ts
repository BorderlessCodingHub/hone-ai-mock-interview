import { Queue } from "bullmq";

import { env } from "@/config/env";

import { redisConnection } from "./resume-queue";

export const REVIEW_ITEM_THEME_BACKFILL_QUEUE_NAME =
  "review-item-theme-backfill";
const REVIEW_ITEM_THEME_BACKFILL_JOB_NAME = "backfill";

/**
 * One job id per deploy: BullMQ ignores an add whose id already exists, so
 * every replica and restart of the same deploy shares one run. The last few
 * records are kept so a restart after the run does not start another one.
 * Without a deployment id (local), a run starts on every worker start.
 */
export function themeBackfillJobId(deploymentId: string | undefined): string {
  return deploymentId
    ? `theme-backfill-${deploymentId}`
    : "theme-backfill-local";
}

const connection = redisConnection;

const reviewItemThemeBackfillQueue = new Queue<
  Record<string, never>,
  void,
  typeof REVIEW_ITEM_THEME_BACKFILL_JOB_NAME
>(REVIEW_ITEM_THEME_BACKFILL_QUEUE_NAME, { connection });

export async function enqueueReviewItemThemeBackfill(): Promise<void> {
  const deploymentId = env.RAILWAY_DEPLOYMENT_ID;
  const keep = deploymentId ? { count: 5 } : true;

  await reviewItemThemeBackfillQueue.add(
    REVIEW_ITEM_THEME_BACKFILL_JOB_NAME,
    {},
    {
      jobId: themeBackfillJobId(deploymentId),
      // The service never throws; a crash mid-run is picked up again as a
      // stalled job, and unresolved items wait for the next deploy.
      attempts: 1,
      removeOnComplete: keep,
      removeOnFail: keep,
    },
  );
}
