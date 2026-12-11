import type {
  ReviewSessionAction,
  ReviewSessionTurnKind,
} from "../../../types/review-sessions";

export type ReviewDisplayMessage =
  | { id: string; kind: "topic"; topic: string; itemIndex: number }
  | {
      id: string;
      kind: "human";
      content: string;
      createdAt: string;
      /** Repeat / Skip / End: shown as a note, never as `content`. */
      action?: ReviewSessionAction;
      /** The turn it was sent with (to take it back if refused). */
      turnId?: string;
    }
  | {
      id: string;
      kind: "ai";
      content: string;
      createdAt: string;
      streaming?: boolean;
    };

export function appendHumanMessage(
  messages: ReviewDisplayMessage[],
  content: string,
  options?: { turnId?: string; action?: ReviewSessionAction },
): ReviewDisplayMessage[] {
  return [
    ...messages,
    {
      id: crypto.randomUUID(),
      kind: "human",
      content,
      createdAt: new Date().toISOString(),
      ...(options?.action ? { action: options.action } : {}),
      ...(options?.turnId ? { turnId: options.turnId } : {}),
    },
  ];
}

export function appendAiMessage(
  messages: ReviewDisplayMessage[],
  content: string,
  options?: { streaming?: boolean },
): ReviewDisplayMessage[] {
  return [
    ...messages,
    {
      id: crypto.randomUUID(),
      kind: "ai",
      content,
      createdAt: new Date().toISOString(),
      ...(options?.streaming ? { streaming: true } : {}),
    },
  ];
}

export function appendTopicDivider(
  messages: ReviewDisplayMessage[],
  topic: string,
  itemIndex: number,
): ReviewDisplayMessage[] {
  return [
    ...messages,
    {
      id: crypto.randomUUID(),
      kind: "topic",
      topic,
      itemIndex,
    },
  ];
}

/**
 * The action a stored turn stands for, or null for a real answer. Read from
 * `kind`, never from the answer text (a marker for the model); turns saved
 * before the field existed are answers.
 */
export function getTurnAction(turn: {
  kind?: ReviewSessionTurnKind;
}): ReviewSessionAction | null {
  const kind = turn.kind ?? "answer";
  return kind === "answer" ? null : kind;
}

/**
 * A chat message in the interview's message shape: an action becomes its
 * `kind`, which the message list renders as a note instead of a bubble.
 */
export function toChatDisplayMessage(
  message: Extract<ReviewDisplayMessage, { kind: "human" | "ai" }>,
) {
  return {
    id: message.id,
    role: message.kind,
    content: message.content,
    createdAt: message.createdAt,
    ...(message.kind === "human" && message.action
      ? { kind: message.action }
      : {}),
    ...(message.kind === "ai" && message.streaming ? { streaming: true } : {}),
  };
}
