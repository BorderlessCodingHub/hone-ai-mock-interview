import { ReviewRepository } from "@/modules/interview/repository/review-repository";
import { StudyRoadmapController } from "@/modules/review-items/controller/study-roadmap-controller";
import { StudyRoadmapRepository } from "@/modules/review-items/repository/study-roadmap-repository";
import { StudyRoadmapService } from "@/modules/review-items/service/study-roadmap-service";

export function makeStudyRoadmapController(): StudyRoadmapController {
  return new StudyRoadmapController(
    new StudyRoadmapService(
      new ReviewRepository(),
      new StudyRoadmapRepository(),
    ),
  );
}
