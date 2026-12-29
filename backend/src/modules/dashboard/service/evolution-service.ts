import type { EvolutionRepository } from "../repository/evolution-repository";
import { deriveEvolution, type DashboardEvolution } from "./evolution";

/** The dashboard's "Your evolution" section, computed from stored data. */
export class EvolutionService {
  constructor(
    private readonly repository: Pick<EvolutionRepository, "loadSource">,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async getForUser(
    userId: number,
    timeZone = "UTC",
  ): Promise<DashboardEvolution> {
    const source = await this.repository.loadSource(userId);
    return deriveEvolution(source, { now: this.clock(), timeZone });
  }
}
