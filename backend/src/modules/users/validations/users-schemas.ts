import { interviewLocaleSchema } from "@/shared";
import { z } from "zod";

export const updateInterviewLocaleSchema = z.object({
  interviewLocale: interviewLocaleSchema,
});

export const MIN_WEEKLY_GOAL = 1;
export const MAX_WEEKLY_GOAL = 14;

/** Interviews per week the user aims for; null clears the goal. */
export const updateWeeklyGoalSchema = z.object({
  weeklyGoal: z
    .number()
    .int()
    .min(MIN_WEEKLY_GOAL)
    .max(MAX_WEEKLY_GOAL)
    .nullable(),
});

export type UpdateWeeklyGoalInput = z.infer<typeof updateWeeklyGoalSchema>;

export type UpdateInterviewLocaleInput = z.infer<
  typeof updateInterviewLocaleSchema
>;
