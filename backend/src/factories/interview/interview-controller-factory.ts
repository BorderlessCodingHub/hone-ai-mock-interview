import {
  makeContentTranslationService,
  makeSourceLocaleReader,
} from "@/factories/content-translation/content-translation-service-factory";
import { InterviewController } from "@/modules/interview/controller/interview-controller";
import { ClosingFeedbackLocalizer } from "@/modules/interview/service/closing-feedback-localizer";

import { makeFeedbackService } from "./feedback-service-factory";
import { makeInterviewStreamService } from "./stream-service-factory";
import { makeReviewGenerationService } from "./review-generation-service-factory";
import { makeSessionService } from "./session-service-factory";

export function makeInterviewController(): InterviewController {
  return new InterviewController(
    makeSessionService(),
    makeInterviewStreamService(),
    makeFeedbackService(),
    makeReviewGenerationService(),
    new ClosingFeedbackLocalizer(
      makeContentTranslationService(),
      makeSourceLocaleReader(),
    ),
  );
}
