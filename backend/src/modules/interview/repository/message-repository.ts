import prisma from "@/infrastructure/database";
import {
  MessageRole,
  type InterviewMessage,
  type MessageKind,
  type MessageRole as MessageRoleType,
} from "../../../../prisma/generated/client";

export type CreateMessageParams = {
  sessionId: string;
  userId: number;
  content: string;
  /** Candidate action this message represents. Defaults to "answer". */
  kind?: MessageKind;
  /** Client turn id shared by the candidate message and its reply. */
  turnId?: string;
};

/** The stored messages of one candidate turn, looked up by its turn id. */
export type StoredTurn = {
  human: InterviewMessage | null;
  ai: InterviewMessage | null;
};

export class MessageRepository {
  async createHuman(params: CreateMessageParams): Promise<InterviewMessage> {
    return this.create(MessageRole.human, params);
  }

  async createAi(params: CreateMessageParams): Promise<InterviewMessage> {
    return this.create(MessageRole.ai, params);
  }

  async findTurn(sessionId: string, turnId: string): Promise<StoredTurn> {
    const rows = await prisma.interviewMessage.findMany({
      where: { sessionId, turnId },
    });
    return {
      human: rows.find((row) => row.role === MessageRole.human) ?? null,
      ai: rows.find((row) => row.role === MessageRole.ai) ?? null,
    };
  }

  /** The newest message of the session (ties broken by id, like the list). */
  async findLatestBySessionId(
    sessionId: string,
  ): Promise<InterviewMessage | null> {
    return prisma.interviewMessage.findFirst({
      where: { sessionId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
  }

  async listBySessionId(sessionId: string): Promise<InterviewMessage[]> {
    return prisma.interviewMessage.findMany({
      where: { sessionId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
  }

  /** Returns up to `limit` messages immediately before `beforeMessageId`, newest first. */
  async listPageBySessionId(
    sessionId: string,
    options: { limit: number; beforeMessageId?: string },
  ): Promise<InterviewMessage[]> {
    const { limit, beforeMessageId } = options;
    const cursor = beforeMessageId
      ? await prisma.interviewMessage.findFirst({
          where: { id: beforeMessageId, sessionId },
          select: { id: true, createdAt: true },
        })
      : null;

    // Keyset on (createdAt, id): messages written in the same millisecond
    // share createdAt, so id breaks the tie instead of dropping them.
    return prisma.interviewMessage.findMany({
      where: {
        sessionId,
        ...(cursor
          ? {
              OR: [
                { createdAt: { lt: cursor.createdAt } },
                { createdAt: cursor.createdAt, id: { lt: cursor.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit,
    });
  }

  private async create(
    role: MessageRoleType,
    params: CreateMessageParams,
  ): Promise<InterviewMessage> {
    const { sessionId, userId, content, kind, turnId } = params;
    return prisma.interviewMessage.create({
      data: {
        sessionId,
        userId,
        role,
        content,
        ...(kind ? { kind } : {}),
        ...(turnId ? { turnId } : {}),
      },
    });
  }
}
