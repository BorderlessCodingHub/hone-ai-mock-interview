import {
  makeContentTranslationService,
  makeSourceLocaleReader,
} from "@/factories/content-translation/content-translation-service-factory";
import { ReviewSessionsController } from "@/modules/review-sessions/controller/review-sessions-controller";
import { ReviewSessionsLocalizer } from "@/modules/review-sessions/service/review-sessions-localizer";

import { makeReviewSessionStreamService } from "./review-session-stream-service-factory";
import { makeReviewSessionsService } from "./review-sessions-service-factory";

export function makeReviewSessionsController(): ReviewSessionsController {
  return new ReviewSessionsController(
    makeReviewSessionsService(),
    makeReviewSessionStreamService(),
    new ReviewSessionsLocalizer(
      makeContentTranslationService(),
      makeSourceLocaleReader(),
    ),
  );
}
