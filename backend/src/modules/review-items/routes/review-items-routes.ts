import { patchReviewItemSchema } from "@/modules/review-items/validations/review-items-schemas";
import { answerFlashcardSchema } from "@/modules/review-items/validations/flashcard-schemas";
import { putStudyRoadmapSchema } from "@/modules/review-items/validations/study-roadmap-schemas";
import { asyncHandler, validate } from "@/shared";
import type { Router } from "express";

import { makeFlashcardsController } from "@/factories/review-items/flashcards-controller-factory";
import { makeReviewItemsController } from "@/factories/review-items/review-items-controller-factory";
import { makeStudyRoadmapController } from "@/factories/review-items/study-roadmap-controller-factory";
import { makeTopicLoopController } from "@/factories/review-items/topic-loop-controller-factory";

export default function reviewItemsRoutes(router: Router): void {
  const controller = makeReviewItemsController();
  const roadmapController = makeStudyRoadmapController();
  const flashcardsController = makeFlashcardsController();
  const topicLoopController = makeTopicLoopController();

  router.get("/", asyncHandler(controller.list));
  // Before "/:id" routes, so "flashcards" is never read as an item id.
  router.get("/flashcards", asyncHandler(flashcardsController.list));
  router.post(
    "/flashcards/answers",
    validate(answerFlashcardSchema),
    asyncHandler(flashcardsController.answer),
  );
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
  router.get("/:id/loop", asyncHandler(topicLoopController.get));
}
