import { ContentTranslatorAdapter } from "@/infrastructure/ai/langgraph/content-translator-adapter";
import { createContentTranslationNode } from "@/infrastructure/ai/langgraph/nodes/content-translation-node";
import type { ISourceLocaleReader } from "@/modules/content-translation/protocols/source-locale-reader";
import { ContentTranslationRepository } from "@/modules/content-translation/repository/content-translation-repository";
import { SourceLocaleRepository } from "@/modules/content-translation/repository/source-locale-repository";
import { ContentTranslationService } from "@/modules/content-translation/service/content-translation-service";

let service: ContentTranslationService | undefined;

/**
 * One shared instance per process, so concurrent requests for the same
 * record reuse one in-flight translation instead of each calling the LLM.
 */
export function makeContentTranslationService(): ContentTranslationService {
  service ??= new ContentTranslationService(
    new ContentTranslationRepository(),
    new ContentTranslatorAdapter(createContentTranslationNode()),
  );
  return service;
}

export function makeSourceLocaleReader(): ISourceLocaleReader {
  return new SourceLocaleRepository();
}
