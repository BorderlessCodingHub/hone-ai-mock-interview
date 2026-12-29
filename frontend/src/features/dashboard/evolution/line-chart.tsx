"use client";

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/utils";

import { scorePointPositions } from "../lib/evolution";

export type LineSeries = {
  key: string;
  label: string;
  values: number[];
  /** Tailwind stroke + fill classes for the line and its dots. */
  strokeClass: string;
  fillClass: string;
};

export type ChartBand = {
  from: number;
  to: number;
  label: string;
  fillClass: string;
  /** Swatch class for the legend under the chart. */
  swatchClass: string;
};

type LineChartProps = {
  series: LineSeries[];
  /** One per x position, oldest first: shown under the first and last. */
  xLabels: string[];
  /** The tooltip text for an x position. */
  describe: (index: number) => string;
  ariaLabel: string;
  yMax: number;
  bands?: ChartBand[];
  /** Name each line at its end (for 2-4 series). */
  endLabels?: boolean;
  height?: number;
  testId?: string;
};

const PAD = { top: 10, right: 10, bottom: 4, left: 10 };
const END_LABEL_WIDTH = 84;

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const update = () => setWidth(node.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/**
 * A small SVG line chart: 2px lines, 8px dots, optional background bands,
 * hairline baseline, a crosshair + tooltip on hover or touch. The numbers
 * also live in a table for screen readers (the caller renders it).
 */
export function LineChart({
  series,
  xLabels,
  describe,
  ariaLabel,
  yMax,
  bands = [],
  endLabels = false,
  height = 160,
  testId,
}: LineChartProps) {
  const [containerRef, width] = useWidth<HTMLDivElement>();
  const reduceMotion = useReducedMotion();
  const [active, setActive] = useState<number | null>(null);

  const count = xLabels.length;
  const right = PAD.right + (endLabels ? END_LABEL_WIDTH : 0);
  const plotWidth = Math.max(0, width - PAD.left - right);
  const plotHeight = height - PAD.top - PAD.bottom;
  const max = Math.max(1, yMax);
  const toY = (value: number) =>
    PAD.top + plotHeight - (Math.min(value, max) / max) * plotHeight;

  const positioned = series.map((line) => ({
    ...line,
    points: scorePointPositions(
      line.values.map((value) => (value / max) * 100),
      plotWidth,
      plotHeight,
    ).map((point) => ({ x: point.x + PAD.left, y: point.y + PAD.top })),
  }));
  const xs = positioned[0]?.points.map((point) => point.x) ?? [];

  function handlePointer(event: ReactPointerEvent<SVGRectElement>) {
    if (xs.length === 0) return;
    const bounds = event.currentTarget.ownerSVGElement?.getBoundingClientRect();
    if (!bounds) return;
    const x = event.clientX - bounds.left;
    let nearest = 0;
    for (let index = 1; index < xs.length; index += 1) {
      if (Math.abs(xs[index]! - x) < Math.abs(xs[nearest]! - x)) {
        nearest = index;
      }
    }
    setActive(nearest);
  }

  // Direct end labels, nudged apart so they never overlap.
  const labelYs = positioned
    .map((line, index) => ({
      index,
      y: line.points.at(-1)?.y ?? toY(0),
    }))
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < labelYs.length; i += 1) {
    if (labelYs[i]!.y - labelYs[i - 1]!.y < 14) {
      labelYs[i]!.y = labelYs[i - 1]!.y + 14;
    }
  }
  const labelY = new Map(labelYs.map((entry) => [entry.index, entry.y]));

  const activeX = active !== null ? xs[active] : undefined;

  return (
    <div className="space-y-1.5" data-testid={testId}>
      <div ref={containerRef} className="relative w-full" style={{ height }}>
        {width > 0 && (
          <svg
            width={width}
            height={height}
            role="img"
            aria-label={ariaLabel}
            className="block overflow-visible"
          >
            {bands.map((band) => (
              <g key={band.label}>
                <rect
                  x={PAD.left}
                  width={plotWidth}
                  y={toY(band.to)}
                  height={toY(band.from) - toY(band.to)}
                  className={band.fillClass}
                />
              </g>
            ))}
            <line
              x1={PAD.left}
              x2={PAD.left + plotWidth}
              y1={toY(0)}
              y2={toY(0)}
              className="stroke-border-hairline"
              strokeWidth={1}
            />
            {activeX !== undefined && (
              <line
                x1={activeX}
                x2={activeX}
                y1={PAD.top}
                y2={toY(0)}
                className="stroke-text-base/40"
                strokeWidth={1}
              />
            )}
            {positioned.map((line, lineIndex) => (
              <g key={line.key} data-series={line.key}>
                {line.points.length > 1 && (
                  <motion.path
                    d={line.points
                      .map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`)
                      .join(" ")}
                    fill="none"
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    className={line.strokeClass}
                    initial={{ pathLength: reduceMotion ? 1 : 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{
                      duration: reduceMotion ? 0 : 0.8,
                      delay: reduceMotion ? 0 : lineIndex * 0.1,
                      ease: "easeOut",
                    }}
                  />
                )}
                {line.points.map((point, index) => (
                  <circle
                    key={index}
                    cx={point.x}
                    cy={point.y}
                    r={active === index ? 5 : 4}
                    strokeWidth={2}
                    className={cn(line.fillClass, "stroke-mist-gray")}
                  />
                ))}
                {endLabels && line.points.length > 0 && (
                  <text
                    x={line.points.at(-1)!.x + 10}
                    y={(labelY.get(lineIndex) ?? 0) + 3.5}
                    className="manrope fill-ink-black text-[11px] font-medium"
                  >
                    {`${line.values.at(-1)} ${line.label}`}
                  </text>
                )}
              </g>
            ))}
            {/* The hover target covers the whole plot, not just the dots. */}
            <rect
              x={0}
              y={0}
              width={width}
              height={height}
              fill="transparent"
              onPointerMove={handlePointer}
              onPointerDown={handlePointer}
              onPointerLeave={() => setActive(null)}
            />
          </svg>
        )}
        {active !== null && activeX !== undefined && (
          <div
            role="presentation"
            className="manrope pointer-events-none absolute top-0 z-10 max-w-56 -translate-x-1/2 rounded-lg bg-ink-black px-2.5 py-1.5 text-xs leading-snug text-paper-white shadow-(--shadow-subtle)"
            style={{
              left: Math.min(Math.max(activeX, 80), Math.max(80, width - 80)),
            }}
          >
            {describe(active)}
          </div>
        )}
      </div>
      {count > 0 && (
        <div
          aria-hidden="true"
          className="manrope flex justify-between text-[10px] text-text-base"
          style={{ paddingLeft: PAD.left, paddingRight: right }}
        >
          <span>{xLabels[0]}</span>
          {count > 1 && <span>{xLabels[count - 1]}</span>}
        </div>
      )}
      {bands.length > 0 && (
        <ul
          className="manrope flex flex-wrap gap-x-4 gap-y-1 pt-1 text-[11px] text-text-base"
          style={{ paddingLeft: PAD.left }}
        >
          {[...bands].reverse().map((band) => (
            <li key={band.label} className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={cn(
                  "size-2.5 rounded-[3px] border border-border-hairline",
                  band.swatchClass,
                )}
              />
              {`${band.label} ${band.from}–${band.to === 100 ? 100 : band.to - 1}`}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
