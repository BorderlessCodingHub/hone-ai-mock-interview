import {
  makeContentTranslationService,
  makeSourceLocaleReader,
} from "@/factories/content-translation/content-translation-service-factory";
import { ReviewItemsController } from "@/modules/review-items/controller/review-items-controller";
import { ReviewItemsLocalizer } from "@/modules/review-items/service/review-items-localizer";

import { makeReviewItemsService } from "./review-items-service-factory";

export function makeReviewItemsController(): ReviewItemsController {
  return new ReviewItemsController(
    makeReviewItemsService(),
    new ReviewItemsLocalizer(
      makeContentTranslationService(),
      makeSourceLocaleReader(),
    ),
  );
}
