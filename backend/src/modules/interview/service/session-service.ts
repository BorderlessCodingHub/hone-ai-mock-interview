import type { CandidateAction } from "@/modules/interview/constants/candidate-actions";
import type { MessageRepository } from "@/modules/interview/repository/message-repository";
import type { SessionRepository } from "@/modules/interview/repository/session-repository";
import { sanitizeJobDescription } from "@/modules/interview/security/sanitize-job-description";
import type { CreateSessionInput } from "@/modules/interview/validations/interview-schemas";
import type { ResumeRepository } from "@/modules/resumes/repository/resume-repository";
import type { SessionQuotaService } from "@/modules/session-quota/service/session-quota-service";
import {
  BadRequestError,
  NotFoundError,
  stripLegacyClosingFeedbackNotice,
} from "@/shared";
import type { SessionSummary } from "./session-summary";
import type { SessionSummaryService } from "./session-summary-service";

export type { SessionFeedbackSummary, SessionSummary } from "./session-summary";

export type SessionMessage = {
  id: string;
  role: "human" | "ai";
  /** Candidate action for human messages; always "answer" for AI messages. */
  kind: CandidateAction;
  content: string;
  createdAt: Date;
  /** Turn id the client sent with this turn; absent on older messages. */
  turnId?: string;
};

export type ListSessionsResult = {
  sessions: SessionSummary[];
  page: number;
  limit: number;
  hasMore: boolean;
};

export type ListMessagesResult = {
  messages: SessionMessage[];
  hasMore: boolean;
};

export class SessionService {
  constructor(
    private readonly sessionRepository: SessionRepository,
    private readonly messageRepository: MessageRepository,
    private readonly resumeRepository: ResumeRepository,
    private readonly sessionQuotaService: SessionQuotaService,
    private readonly sessionSummaryService: SessionSummaryService,
  ) {}

  async createSession(
    userId: number,
    input: CreateSessionInput,
  ): Promise<{ id: string }> {
    const resume = await this.resumeRepository.findByIdAndUserId(
      input.resumeId,
      userId,
    );

    if (!resume) {
      throw new NotFoundError();
    }

    if (resume.status !== "ready") {
      const message =
        resume.status === "processing"
          ? "Resume is still being processed"
          : resume.status === "failed"
            ? "Resume processing failed"
            : "Resume is not ready for interview";
      throw new BadRequestError(message);
    }

    const session = await this.sessionQuotaService.runWithSlot(
      userId,
      "practice",
      (tx) =>
        this.sessionRepository.create(
          {
            userId,
            resumeId: input.resumeId,
            resumeName: resume.name,
            level: input.level,
            interviewLocale: input.interviewLocale,
            jobDescription: input.jobDescription
              ? sanitizeJobDescription(input.jobDescription)
              : null,
            maxTurns: input.turns + 1,
          },
          tx,
        ),
    );

    return { id: session.id };
  }

  async listSessions(
    userId: number,
    params: { page: number; limit: number },
  ): Promise<ListSessionsResult> {
    const { page, limit } = params;
    const skip = (page - 1) * limit;
    const rows = await this.sessionRepository.listByUserId(userId, {
      skip,
      take: limit + 1,
    });

    const hasMore = rows.length > limit;
    const sessions = await this.sessionSummaryService.toSummaries(
      userId,
      rows.slice(0, limit),
    );

    return { sessions, page, limit, hasMore };
  }

  async getSession(userId: number, sessionId: string): Promise<SessionSummary> {
    const session = await this.sessionRepository.findWithFeedbackByIdAndUserId(
      sessionId,
      userId,
    );
    if (!session) throw new NotFoundError();
    return this.sessionSummaryService.toSummary(userId, session);
  }

  async getMessages(
    userId: number,
    sessionId: string,
    options: { limit: number; before?: string },
  ): Promise<ListMessagesResult> {
    const session = await this.sessionRepository.findByIdAndUserId(
      sessionId,
      userId,
    );

    if (!session) {
      throw new NotFoundError();
    }

    const rows = await this.messageRepository.listPageBySessionId(sessionId, {
      limit: options.limit + 1,
      beforeMessageId: options.before,
    });

    const hasMore = rows.length > options.limit;
    const page = hasMore ? rows.slice(0, options.limit) : rows;

    const messages = page.reverse().map((message) => ({
      id: message.id,
      role: message.role,
      kind: message.kind,
      // Older closing feedback was saved with an "items are being generated"
      // notice; the session's reviewGenerationStatus says that now.
      content:
        message.role === "ai"
          ? stripLegacyClosingFeedbackNotice(message.content)
          : message.content,
      createdAt: message.createdAt,
      ...(message.turnId ? { turnId: message.turnId } : {}),
    }));

    return { messages, hasMore };
  }

  async deleteSession(userId: number, sessionId: string): Promise<void> {
    const session = await this.sessionRepository.findByIdAndUserId(
      sessionId,
      userId,
    );

    if (!session) {
      throw new NotFoundError();
    }

    await this.sessionRepository.deleteByIdAndUserId(sessionId, userId);
  }
}
