import type { Request, Response } from "express";
import { z } from "zod";

import type { EvolutionService } from "../service/evolution-service";
import { evolutionQuerySchema } from "../validations/evolution-schemas";

export class EvolutionController {
  constructor(private readonly evolutionService: EvolutionService) {}

  get = async (req: Request, res: Response): Promise<void> => {
    const query = evolutionQuerySchema.safeParse(req.query);
    if (!query.success) {
      res.status(422).json({
        message: "Validation failed",
        errors: z.treeifyError(query.error),
      });
      return;
    }
    res
      .status(200)
      .json(await this.evolutionService.getForUser(req.userId!, query.data.tz));
  };
}
