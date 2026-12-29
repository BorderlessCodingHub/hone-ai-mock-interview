import { asyncHandler } from "@/shared";
import type { Router } from "express";

import { makeEvolutionController } from "@/factories/dashboard/evolution-controller-factory";

export default function dashboardRoutes(router: Router): void {
  const controller = makeEvolutionController();

  router.get("/evolution", asyncHandler(controller.get));
}
