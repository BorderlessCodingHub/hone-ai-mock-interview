import { ReviewRepository } from "@/modules/interview/repository/review-repository";
import { TopicLoopController } from "@/modules/review-items/controller/topic-loop-controller";
import { TopicLoopRepository } from "@/modules/review-items/repository/topic-loop-repository";
import { TopicLoopService } from "@/modules/review-items/service/topic-loop-service";

export function makeTopicLoopController(): TopicLoopController {
  return new TopicLoopController(
    new TopicLoopService(new ReviewRepository(), new TopicLoopRepository()),
  );
}
