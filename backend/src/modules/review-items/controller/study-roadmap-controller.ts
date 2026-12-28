import type { StudyRoadmapService } from "@/modules/review-items/service/study-roadmap-service";
import type {
  GetStudyRoadmapResponse,
  StudyRoadmapInput,
} from "@/modules/review-items/validations/study-roadmap-schemas";
import type { Request, Response } from "express";

export class StudyRoadmapController {
  constructor(private readonly studyRoadmapService: StudyRoadmapService) {}

  get = async (req: Request, res: Response): Promise<void> => {
    const roadmap = await this.studyRoadmapService.getForItem(
      req.userId!,
      String(req.params.id),
    );
    const body: GetStudyRoadmapResponse = { roadmap };
    res.status(200).json(body);
  };

  put = async (req: Request, res: Response): Promise<void> => {
    const roadmap = await this.studyRoadmapService.saveForItem(
      req.userId!,
      String(req.params.id),
      req.body as StudyRoadmapInput,
    );
    const body: GetStudyRoadmapResponse = { roadmap };
    res.status(200).json(body);
  };
}
