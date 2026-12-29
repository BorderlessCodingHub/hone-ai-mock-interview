import { ReviewRepository } from "@/modules/interview/repository/review-repository";
import { WeakAnswerRepository } from "@/modules/interview/repository/weak-answer-repository";
import { FlashcardsController } from "@/modules/review-items/controller/flashcards-controller";
import { FlashcardReviewRepository } from "@/modules/review-items/repository/flashcard-review-repository";
import { StudyRoadmapRepository } from "@/modules/review-items/repository/study-roadmap-repository";
import { FlashcardsService } from "@/modules/review-items/service/flashcards-service";

export function makeFlashcardsController(): FlashcardsController {
  return new FlashcardsController(
    new FlashcardsService(
      new ReviewRepository(),
      new StudyRoadmapRepository(),
      new FlashcardReviewRepository(),
      new WeakAnswerRepository(),
    ),
  );
}
