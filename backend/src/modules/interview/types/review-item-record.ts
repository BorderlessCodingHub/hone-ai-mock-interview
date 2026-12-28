import type { ReviewPriority } from "@/modules/interview/validations/interview-schemas";
import type { ReviewItemStatus } from "../../../../prisma/generated/client";

export type ReviewItemRecord = {
  id: string;
  userId: number;
  sessionId: string | null;
  topic: string;
  angle: string;
  /** One of THEMES, or null for items created before themes existed. */
  theme: string | null;
  description: string;
  priority: ReviewPriority;
  status: ReviewItemStatus;
  learnedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};
