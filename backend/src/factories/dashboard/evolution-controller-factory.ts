import { EvolutionController } from "@/modules/dashboard/controller/evolution-controller";
import { EvolutionRepository } from "@/modules/dashboard/repository/evolution-repository";
import { EvolutionService } from "@/modules/dashboard/service/evolution-service";

export function makeEvolutionController(): EvolutionController {
  return new EvolutionController(
    new EvolutionService(new EvolutionRepository()),
  );
}
