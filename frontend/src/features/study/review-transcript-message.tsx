"use client";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { InterviewActionChip } from "@/features/interview/interview-action-chip";
import type { DisplayMessage } from "@/features/interview/interview-message-list";
import { InterviewMessageBubble } from "@/features/interview/interview-message-bubble";
import { getMessageAction } from "@/features/interview/lib/interview-actions";

/**
 * One message of a review transcript with topic dividers (live chat and
 * past sessions): a Repeat / Skip / End turn is the interview's note chip,
 * with review wording; anything else is a chat bubble.
 */
export function ReviewTranscriptMessage({
  message,
}: {
  message: DisplayMessage;
}) {
  const { t } = useAppLocale();
  const action = getMessageAction(message);
  if (action) {
    return <InterviewActionChip action={action} copy={t.review.actions} />;
  }

  return (
    <InterviewMessageBubble
      role={message.role}
      content={message.content}
      isStreaming={"streaming" in message && Boolean(message.streaming)}
      isTyping={"typing" in message && Boolean(message.typing)}
    />
  );
}
