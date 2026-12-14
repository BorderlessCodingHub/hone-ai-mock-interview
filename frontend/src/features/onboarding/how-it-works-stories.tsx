"use client";

import {
  BookOpen,
  Briefcase,
  CheckCircle2,
  FileText,
  MessageCircle,
  Sparkles,
  Target,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";

import { clipForLocale } from "./lib/clips";
import { STORIES, type StoryId } from "./lib/stories";
import { StoriesPlayer, type PlayerStory } from "./stories-player";

/** Icons around the phone; the hero story has none. */
const STICKERS: Partial<Record<StoryId, readonly LucideIcon[]>> = {
  tailored: [FileText, Briefcase, Sparkles],
  feedback: [CheckCircle2, TrendingUp, MessageCircle],
  study: [BookOpen, Target, Sparkles],
};

type HowItWorksStoriesProps = {
  /** "Got it" on the last story. */
  onDone: () => void;
  /** The X, Escape or a swipe down. */
  onClose: () => void;
  /** Extra link under the last story's button (How to use: redo answers). */
  secondaryAction?: { label: string; onClick: () => void };
};

/** "How it works": what Hone does, before the questionnaire. */
export function HowItWorksStories(props: HowItWorksStoriesProps) {
  const { locale, t } = useAppLocale();
  const copy = t.onboarding.stories;
  const stories: PlayerStory[] = STORIES.map((story) => ({
    ...story,
    video: clipForLocale(story.video, locale),
    ...copy[story.id],
    stickers: STICKERS[story.id],
  }));
  return (
    <StoriesPlayer
      stories={stories}
      label={copy.label}
      doneLabel={copy.gotIt}
      {...props}
    />
  );
}
