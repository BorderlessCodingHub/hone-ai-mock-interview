"use client";

import { forwardRef, useImperativeHandle, useRef, type Ref } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type PanInfo,
  type Variants,
} from "motion/react";
import { Check, RotateCw, X } from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { TranslatingText } from "@/features/study/content-translation-ui";
import { cn } from "@/lib/utils";
import type { FlashcardResult } from "@/types/flashcards";

import type { Flashcard } from "./flashcard-deck";

/** How far (px) or how fast (px/s) a drag must go to count as an answer. */
const SWIPE_DISTANCE = 110;
const SWIPE_VELOCITY = 600;
const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export type FlashcardDeckHandle = {
  /** Moves focus to the top card (its flip button, or the answer). */
  focusCard: () => void;
};

type FlashcardDeckViewProps = {
  deck: Flashcard[];
  index: number;
  flipped: boolean;
  /** Where the last card left: 1 right (remembered), -1 left (forgot). */
  direction: 1 | -1;
  translating: boolean;
  onFlip: () => void;
  onAnswer: (result: FlashcardResult) => void;
};

/**
 * The card stack: the current card on top of one or two peeking cards. The
 * card flips in 3D, leaves left or right when answered, and can be swiped
 * once flipped. With reduced motion it only crossfades.
 */
export const FlashcardDeckView = forwardRef(function FlashcardDeckView(
  {
    deck,
    index,
    flipped,
    direction,
    translating,
    onFlip,
    onAnswer,
  }: FlashcardDeckViewProps,
  ref: Ref<FlashcardDeckHandle>,
) {
  const card = deck[index];
  const peeking = Math.min(2, deck.length - index - 1);

  return (
    <div className="relative" style={{ perspective: 1400 }}>
      {/* Decorative cards peeking under the current one. */}
      {Array.from({ length: peeking }, (_, depth) => (
        <div
          key={depth}
          aria-hidden="true"
          data-testid="flashcard-peek"
          className="absolute inset-0 rounded-(--radius-cards) border border-border-hairline bg-paper-white shadow-(--shadow-subtle)"
          style={{
            transform: `translateY(${(depth + 1) * 10}px) scale(${1 - (depth + 1) * 0.04})`,
            opacity: 1 - (depth + 1) * 0.25,
            zIndex: -1 - depth,
          }}
        />
      ))}
      <div className="grid">
        <AnimatePresence initial={false} custom={direction}>
          {card && (
            <TopCard
              key={card.key}
              ref={ref}
              card={card}
              flipped={flipped}
              direction={direction}
              translating={translating}
              onFlip={onFlip}
              onAnswer={onAnswer}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
});

function cardVariants(reduced: boolean): Variants {
  if (reduced) {
    return {
      enter: { opacity: 0 },
      center: { opacity: 1, transition: { duration: 0.2 } },
      exit: { opacity: 0, transition: { duration: 0.15 } },
    };
  }
  return {
    // The next card rises from the stack behind.
    enter: { opacity: 0.6, scale: 0.94, y: 14 },
    center: {
      opacity: 1,
      scale: 1,
      y: 0,
      transition: { type: "spring", stiffness: 320, damping: 30 },
    },
    exit: (dir: 1 | -1) => ({
      x: dir * 520,
      opacity: 0,
      transition: { duration: 0.36, ease: EASE_OUT },
    }),
  };
}

type TopCardProps = Omit<FlashcardDeckViewProps, "deck" | "index"> & {
  card: Flashcard;
};

const TopCard = forwardRef(function TopCard(
  { card, flipped, translating, onFlip, onAnswer }: TopCardProps,
  ref: Ref<FlashcardDeckHandle>,
) {
  const { t } = useAppLocale();
  const copy = t.study.flashcards;
  const reduced = useReducedMotion() ?? false;
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-240, 240], [-14, 14]);
  const rememberOpacity = useTransform(x, [24, SWIPE_DISTANCE], [0, 1]);
  const forgetOpacity = useTransform(x, [-SWIPE_DISTANCE, -24], [1, 0]);
  // The chip row fades out before a stamp fades in, so they never overlap.
  const chipsOpacity = useTransform(x, [-40, -12, 12, 40], [0, 1, 1, 0]);
  const frontRef = useRef<HTMLButtonElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const draggedRef = useRef(false);

  useImperativeHandle(ref, () => ({
    focusCard: () => {
      (flipped ? backRef.current : frontRef.current)?.focus({
        preventScroll: true,
      });
    },
  }));

  const canSwipe = flipped && !reduced;

  function handleDragEnd(_event: unknown, info: PanInfo) {
    const { offset, velocity } = info;
    if (offset.x > SWIPE_DISTANCE || velocity.x > SWIPE_VELOCITY) {
      onAnswer("remembered");
    } else if (offset.x < -SWIPE_DISTANCE || velocity.x < -SWIPE_VELOCITY) {
      onAnswer("forgot");
    }
    // A drag that ends without an answer must not count as a tap.
    window.setTimeout(() => (draggedRef.current = false), 0);
  }

  const faceClass =
    "[grid-area:1/1] flex min-h-[19rem] flex-col rounded-(--radius-cards) border border-border-hairline p-6 shadow-(--shadow-subtle) sm:min-h-[21rem] sm:p-8";
  // Explicit 3D transforms on both faces: Safari ignores backface-visibility
  // on a face without one. With reduced motion the faces crossfade instead.
  const faceStyle = (side: "front" | "back") =>
    reduced
      ? undefined
      : ({
          backfaceVisibility: "hidden",
          WebkitBackfaceVisibility: "hidden",
          transform: side === "front" ? "rotateY(0deg)" : "rotateY(180deg)",
        } as const);
  const fadeClass = (visible: boolean) =>
    reduced &&
    cn(
      "transition-opacity duration-200",
      visible ? "opacity-100" : "opacity-0",
    );

  return (
    <motion.div
      variants={cardVariants(reduced)}
      initial="enter"
      animate="center"
      exit="exit"
      style={reduced ? undefined : { x, rotate, perspective: 1400 }}
      drag={canSwipe ? "x" : false}
      dragSnapToOrigin
      dragElastic={0.7}
      onDragStart={() => (draggedRef.current = true)}
      onDragEnd={handleDragEnd}
      data-testid="flashcard"
      data-field={card.field}
      data-flipped={flipped || undefined}
      className={cn(
        "relative [grid-area:1/1] touch-pan-y select-none",
        canSwipe && "cursor-grab active:cursor-grabbing",
      )}
    >
      <motion.div
        className="grid"
        style={
          reduced
            ? undefined
            : {
                transformStyle: "preserve-3d",
                WebkitTransformStyle: "preserve-3d",
              }
        }
        initial={false}
        animate={reduced ? undefined : { rotateY: flipped ? 180 : 0 }}
        transition={{ duration: 0.46, ease: EASE_OUT }}
      >
        {/* Front: the question. Tapping it flips the card. */}
        <button
          ref={frontRef}
          type="button"
          onClick={() => {
            if (!draggedRef.current) onFlip();
          }}
          aria-label={`${copy.types[card.field]}. ${card.front} ${copy.flipLabel}`}
          inert={flipped || undefined}
          style={faceStyle("front")}
          className={cn(
            faceClass,
            fadeClass(!flipped),
            "cursor-pointer bg-paper-white text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2",
          )}
        >
          <CardChip>{copy.types[card.field]}</CardChip>
          <TranslatingText translating={translating}>
            {card.eyebrow && (
              <p className="manrope mt-5 text-xs font-medium text-text-base">
                {card.eyebrow}
              </p>
            )}
            <p
              className={cn(
                "instrument-serif mt-3 leading-tight tracking-[-0.02em] wrap-break-word text-ink-black",
                // A real interview question can be long: a smaller size keeps it on the card.
                card.front.length > 90
                  ? "text-[1.375rem] sm:text-[1.625rem]"
                  : "text-[1.75rem] sm:text-[2rem]",
                card.field === "question" && "italic",
              )}
            >
              {card.front}
            </p>
          </TranslatingText>
          <span className="manrope mt-auto flex items-center gap-1.5 pt-6 text-xs text-text-base">
            <RotateCw aria-hidden="true" className="h-3.5 w-3.5" />
            {copy.tapToFlip}
          </span>
        </button>

        {/* Back: the answer. */}
        <div
          ref={backRef}
          tabIndex={-1}
          aria-hidden={!flipped || undefined}
          inert={!flipped || undefined}
          data-testid="flashcard-back"
          style={faceStyle("back")}
          className={cn(
            faceClass,
            fadeClass(flipped),
            // Opaque, so the cards underneath never show through.
            "bg-jade-pale focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2",
          )}
        >
          <motion.div
            style={{ opacity: chipsOpacity }}
            className="flex items-center gap-2"
          >
            <CardChip>{copy.types[card.field]}</CardChip>
            <span className="manrope text-xs font-medium text-jade-deep">
              {copy.backLabel[card.field]}
            </span>
          </motion.div>
          <p className="manrope mt-4 text-sm font-semibold leading-snug text-ink-black">
            {card.front}
          </p>
          <TranslatingText
            translating={
              translating && (card.field === "auto" || card.field === "question")
            }
          >
            <p className="manrope mt-3 text-base leading-relaxed whitespace-pre-line wrap-break-word text-ink-black">
              {card.back}
            </p>
          </TranslatingText>
        </div>
      </motion.div>

      {/* Drag feedback: which answer the swipe is heading to. */}
      {canSwipe && (
        <>
          <motion.span
            aria-hidden="true"
            style={{ opacity: rememberOpacity }}
            className="manrope pointer-events-none absolute top-5 left-5 inline-flex -rotate-6 items-center gap-1 rounded-full border-2 border-jade bg-paper-white px-3 py-1 text-sm font-bold text-jade-deep"
          >
            <Check className="h-4 w-4" />
            {copy.remembered}
          </motion.span>
          <motion.span
            aria-hidden="true"
            style={{ opacity: forgetOpacity }}
            className="manrope pointer-events-none absolute top-5 right-5 inline-flex rotate-6 items-center gap-1 rounded-full border-2 border-(--status-critical-foreground) bg-paper-white px-3 py-1 text-sm font-bold text-(--status-critical-foreground)"
          >
            <X className="h-4 w-4" />
            {copy.forgot}
          </motion.span>
        </>
      )}
    </motion.div>
  );
});

function CardChip({ children }: { children: string }) {
  return (
    <span
      data-testid="flashcard-type"
      className="manrope inline-flex w-fit items-center rounded-full bg-jade-mist px-2.5 py-0.5 text-xs font-semibold text-jade-deep"
    >
      {children}
    </span>
  );
}
