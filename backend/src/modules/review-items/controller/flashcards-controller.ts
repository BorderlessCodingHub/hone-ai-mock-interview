import type { FlashcardsService } from "@/modules/review-items/service/flashcards-service";
import {
  listFlashcardsQuerySchema,
  type AnswerFlashcardInput,
} from "@/modules/review-items/validations/flashcard-schemas";
import type { Request, Response } from "express";
import { z } from "zod";

export class FlashcardsController {
  constructor(private readonly flashcardsService: FlashcardsService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const query = listFlashcardsQuerySchema.safeParse(req.query);
    if (!query.success) {
      res.status(422).json({
        message: "Validation failed",
        errors: z.treeifyError(query.error),
      });
      return;
    }
    const until = query.data.until ? new Date(query.data.until) : undefined;
    res
      .status(200)
      .json(await this.flashcardsService.listDue(req.userId!, { until }));
  };

  answer = async (req: Request, res: Response): Promise<void> => {
    const card = await this.flashcardsService.answer(
      req.userId!,
      req.body as AnswerFlashcardInput,
    );
    res.status(200).json({ card });
  };
}
