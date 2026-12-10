import {
  makeContentTranslationService,
  makeSourceLocaleReader,
} from "@/factories/content-translation/content-translation-service-factory";
import { WeakAnswersController } from "@/modules/weak-answers/controller/weak-answers-controller";
import { WeakAnswersLocalizer } from "@/modules/weak-answers/service/weak-answers-localizer";

import { makeWeakAnswersService } from "./weak-answers-service-factory";

export function makeWeakAnswersController(): WeakAnswersController {
  return new WeakAnswersController(
    makeWeakAnswersService(),
    new WeakAnswersLocalizer(
      makeContentTranslationService(),
      makeSourceLocaleReader(),
    ),
  );
}
