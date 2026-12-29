import { ReviewRepository } from "@/modules/interview/repository/review-repository";
import { WeakAnswerRepository } from "@/modules/interview/repository/weak-answer-repository";
import { WeakAnswerLinker } from "@/modules/review-items/linking/weak-answer-linker";

export function makeWeakAnswerLinker(): WeakAnswerLinker {
  return new WeakAnswerLinker(new ReviewRepository(), new WeakAnswerRepository());
}
