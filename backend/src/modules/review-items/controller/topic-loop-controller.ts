import type { TopicLoopService } from "@/modules/review-items/service/topic-loop-service";
import type { Request, Response } from "express";

export class TopicLoopController {
  constructor(private readonly topicLoopService: TopicLoopService) {}

  get = async (req: Request, res: Response): Promise<void> => {
    const body = await this.topicLoopService.getForItem(
      req.userId!,
      String(req.params.id),
    );
    res.status(200).json(body);
  };
}
