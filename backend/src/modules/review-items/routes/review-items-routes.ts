import { patchReviewItemSchema } from "@/modules/review-items/validations/review-items-schemas";
import { putStudyRoadmapSchema } from "@/modules/review-items/validations/study-roadmap-schemas";
import { asyncHandler, validate } from "@/shared";
import type { Router } from "express";

import { makeReviewItemsController } from "@/factories/review-items/review-items-controller-factory";
import { makeStudyRoadmapController } from "@/factories/review-items/study-roadmap-controller-factory";

export default function reviewItemsRoutes(router: Router): void {
  const controller = makeReviewItemsController();
  const roadmapController = makeStudyRoadmapController();

  router.get("/", asyncHandler(controller.list));
  router.patch(
    "/:id",
    validate(patchReviewItemSchema),
    asyncHandler(controller.updateStatus),
  );
  router.delete("/:id", asyncHandler(controller.remove));
  router.get("/:id/roadmap", asyncHandler(roadmapController.get));
  router.put(
    "/:id/roadmap",
    validate(putStudyRoadmapSchema),
    asyncHandler(roadmapController.put),
  );
}
