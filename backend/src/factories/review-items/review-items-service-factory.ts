import { ReviewRepository } from "@/modules/interview/repository/review-repository";
import { WeakAnswerRepository } from "@/modules/interview/repository/weak-answer-repository";
import { StudyRoadmapRepository } from "@/modules/review-items/repository/study-roadmap-repository";
import { ReviewItemsService } from "@/modules/review-items/service/review-items-service";

export function makeReviewItemsService(): ReviewItemsService {
  return new ReviewItemsService(
    new ReviewRepository(),
    new StudyRoadmapRepository(),
    new WeakAnswerRepository(),
  );
}
