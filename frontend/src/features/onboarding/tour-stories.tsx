"use client";

import {
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  FileText,
  FileUp,
  History,
  LayoutDashboard,
  ListChecks,
  Menu,
  MessageCircle,
  Mic,
  PartyPopper,
  Play,
  Rocket,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  type LucideIcon,
} from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";

import { clipForLocale } from "./lib/clips";
import {
  highlightsForLocale,
  TOUR_STORIES,
  type TourStoryId,
} from "./lib/tour-stories";
import { StoriesPlayer, type PlayerStory } from "./stories-player";

const STICKERS: Record<TourStoryId, readonly LucideIcon[]> = {
  welcome: [Sparkles, LayoutDashboard, Rocket],
  uploadResume: [FileUp, FileText, CheckCircle2],
  startPractice: [Play, FileText, Mic],
  stats: [TrendingUp, Trophy, CheckCircle2],
  reviewItems: [ListChecks, BookOpen, Target],
  sessions: [History, MessageCircle, Clock],
  mobileNav: [Compass, Menu, LayoutDashboard],
  done: [PartyPopper, Sparkles, CheckCircle2],
};

/**
 * The dashboard tour as stories: each step shows that area of the app in
 * the phone, with a ring on what it talks about, and ends on "You're all
 * set". Clips and boxes follow the app language.
 */
export function TourStories({
  onDone,
  onClose,
}: {
  /** The button on the last story. */
  onDone: () => void;
  /** The X, Escape or a swipe down. */
  onClose: () => void;
}) {
  const { locale, t } = useAppLocale();
  const steps = t.onboarding.steps;
  const copy = t.onboarding.tour;
  const stories: PlayerStory[] = TOUR_STORIES.map((story) => ({
    ...story,
    video: "video" in story ? clipForLocale(story.video, locale) : undefined,
    highlights: highlightsForLocale(story, locale),
    title: steps[story.id].title,
    body: steps[story.id].content,
    videoLabel: story.id === "done" ? "" : copy.videoLabels[story.id],
    stickers: STICKERS[story.id],
  }));
  return (
    <StoriesPlayer
      stories={stories}
      label={copy.label}
      doneLabel={copy.done}
      onDone={onDone}
      onClose={onClose}
    />
  );
}
