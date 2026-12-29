import {
  updateInterviewLocaleSchema,
  updateWeeklyGoalSchema,
} from "@/modules/users/validations/users-schemas";
import { asyncHandler, validate } from "@/shared";
import type { Router } from "express";

import { makeUsersController } from "@/factories/users/users-controller-factory";

export default function usersRoutes(router: Router): void {
  const controller = makeUsersController();

  router.get("/me", asyncHandler(controller.getMe));

  router.patch(
    "/me/interview-locale",
    validate(updateInterviewLocaleSchema),
    asyncHandler(controller.updateInterviewLocale),
  );

  router.patch(
    "/me/weekly-goal",
    validate(updateWeeklyGoalSchema),
    asyncHandler(controller.updateWeeklyGoal),
  );

  router.patch("/me/tutorial", asyncHandler(controller.completeTutorial));
}
