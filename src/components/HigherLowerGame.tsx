"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { formatPopulation } from "@/lib/format";
import { citySlug } from "@/lib/slug";
import { Confetti } from "@/components/Confetti";

/** Compact row the server sends: [city, state code, population]. Keeps the page small. */
export type GameCity = [name: string, state: string, population: number];

type Phase = "start" | "playing" | "done";
type Guess = "higher" | "lower";
type Result = { guess: Guess; correct: boolean };

const BEST_KEY = "cg-higher-lower-best";
// Scores that earn a badge and confetti mid-run.
const MILESTONES = [10, 25, 50, 100];
// A new best below this doesn't set off confetti (a first score of 1 isn't a party).
const CONFETTI_FLOOR = 5;

// The gap between the two cities narrows as the score climbs.
// Ratio = bigger population / smaller population.
function ratioRange(score: number): [number, number] {
  if (score < 5) return [2, Infinity];
  if (score < 15) return [1.25, 4];
  return [1, 1.6];
}

function randomIndex(n: number): number {
  return Math.floor(Math.random() * n);
}

/** Pick the next city for `from`, avoiding repeats and exact ties, within the difficulty range. */
function pickNext(cities: GameCity[], from: GameCity, used: Set<number>, score: number): number {
  const [lo, hi] = ratioRange(score);
  let fallback = -1;
  for (let tries = 0; tries < 400; tries++) {
    const i = randomIndex(cities.length);
    const c = cities[i];
    if (used.has(i) || c[2] === from[2]) continue;
    if (fallback < 0) fallback = i;
    const ratio = Math.max(c[2], from[2]) / Math.min(c[2], from[2]);
    if (ratio >= lo && ratio <= hi) return i;
  }
  return fallback >= 0 ? fallback : randomIndex(cities.length);
}

// Browser storage is a convenience only: it can be missing or blocked.
function readBestRaw(): string | null {
  try {
    return window.localStorage.getItem(BEST_KEY);
  } catch {
    return null;
  }
}
function writeBest(n: number) {
  try {
    window.localStorage.setItem(BEST_KEY, String(n));
  } catch {
    /* storage unavailable: the game still works */
  }
}
const noSubscribe = () => () => {};

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex-1 basis-[140px] rounded-lg border border-line bg-panel px-4 py-3">
      <div className="text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">{label}</div>
      <div className="text-2xl font-bold text-ink">{children}</div>
    </div>
  );
}

function CityName({ c }: { c: GameCity }) {
  return (
    <h2 className="font-serif text-[28px] font-bold leading-tight text-ink sm:text-[32px]">
      {c[0]}, <span className="text-muted">{c[1]}</span>
    </h2>
  );
}

export function HigherLowerGame({ cities }: { cities: GameCity[] }) {
  const [phase, setPhase] = useState<Phase>("start");
  const [left, setLeft] = useState(0);
  const [right, setRight] = useState(0);
  const [used, setUsed] = useState<Set<number>>(new Set());
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [newBest, setNewBest] = useState(false);
  const [copied, setCopied] = useState(false);
  const [milestone, setMilestone] = useState<number | null>(null);
  // Read only in the browser (the server renders none), so hydration matches.
  const bestRaw = useSyncExternalStore(noSubscribe, readBestRaw, () => null);
  const best = bestRaw ? Number(bestRaw) || 0 : 0;

  if (cities.length < 2) {
    return (
      <section className="rounded-xl border border-line p-6 sm:p-8">
        <p className="text-muted">The city list is not available right now. Please try again in a few minutes.</p>
      </section>
    );
  }

  function start() {
    const a = randomIndex(cities.length);
    const seen = new Set([a]);
    const b = pickNext(cities, cities[a], seen, 0);
    seen.add(b);
    setLeft(a);
    setRight(b);
    setUsed(seen);
    setScore(0);
    setResult(null);
    setNewBest(false);
    setCopied(false);
    setMilestone(null);
    setPhase("playing");
  }

  function guess(g: Guess) {
    if (result) return;
    const higher = cities[right][2] > cities[left][2];
    const correct = (g === "higher") === higher;
    setResult({ guess: g, correct });
    if (correct) {
      const s = score + 1;
      setScore(s);
      if (MILESTONES.includes(s)) setMilestone(s);
    }
  }

  function next() {
    if (!result) return;
    if (!result.correct) {
      if (score > best) {
        writeBest(score);
        setNewBest(true);
      }
      setPhase("done");
      return;
    }
    const seen = new Set(used);
    // Start over on repeats once most of the list has been seen.
    if (seen.size > cities.length - 10) seen.clear();
    const n = pickNext(cities, cities[right], seen, score);
    seen.add(right);
    seen.add(n);
    setLeft(right);
    setRight(n);
    setUsed(seen);
    setResult(null);
    setMilestone(null);
  }

  async function copyResult(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  if (phase === "start") {
    return (
      <section aria-labelledby="start" className="rounded-xl border border-line p-6 sm:p-8">
        <h2 id="start" className="font-serif text-[26px] font-bold text-ink">How to play</h2>
        <p className="mt-2 text-muted">
          You see one city and its population. Guess whether the next city has more people or fewer. Each right answer adds a point,
          and the cities get closer in size as your score climbs. One wrong answer ends the run.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <button type="button" onClick={start} className="h-12 rounded-lg bg-cobalt px-6 font-semibold text-white hover:bg-cobalt-dark">
            Start
          </button>
          {best > 0 ? <span className="text-sm text-muted">Your best: {best}</span> : null}
        </div>
      </section>
    );
  }

  if (phase === "playing") {
    const a = cities[left];
    const b = cities[right];
    return (
      <div className="relative overflow-hidden">
        {milestone ? <Confetti key={milestone} /> : null}
        {milestone ? (
          <p className="relative mb-4 text-center">
            <span className="inline-block rounded-full bg-[#f2b632] px-3 py-1 text-[12px] font-bold uppercase tracking-[0.06em] text-navy">
              {milestone} in a row!
            </span>
          </p>
        ) : null}
        <div className="mb-5 flex flex-wrap gap-3">
          <Stat label="Score">{score}</Stat>
          <Stat label="Best">{Math.max(best, score)}</Stat>
        </div>

        <section aria-label="Compare two cities" className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2 rounded-xl border border-line bg-panel p-6">
            <CityName c={a} />
            <p className="text-sm text-muted">has a population of</p>
            <p className="text-3xl font-bold text-ink">{formatPopulation(a[2])}</p>
          </div>

          <div className="flex flex-col gap-2 rounded-xl border border-line p-6">
            <CityName c={b} />
            {result ? (
              <>
                <p className="text-sm text-muted">has a population of</p>
                <p className="text-3xl font-bold text-ink">{formatPopulation(b[2])}</p>
              </>
            ) : (
              <>
                <p className="text-sm text-muted">has</p>
                <div className="mt-1 grid grid-cols-2 gap-3">
                  <button type="button" onClick={() => guess("higher")} className="h-14 rounded-lg bg-cobalt text-[17px] font-semibold text-white hover:bg-cobalt-dark">
                    More ↑
                  </button>
                  <button type="button" onClick={() => guess("lower")} className="h-14 rounded-lg border border-cobalt text-[17px] font-semibold text-cobalt-dark hover:bg-panel">
                    Fewer ↓
                  </button>
                </div>
                <p className="text-sm text-muted">people than {a[0]}.</p>
              </>
            )}
          </div>
        </section>

        <div aria-live="polite">
          {result ? (
            <div
              className={`mt-5 rounded-lg border px-4 py-3 text-[15px] ${
                result.correct ? "border-[#b7dfc4] bg-[#eef8f1] text-[#14532d]" : "border-[#f5c9ab] bg-[#fff4ed] text-[#7c2d12]"
              }`}
            >
              {result.correct ? "Correct: " : "Not quite: "}
              {b[0]} has {b[2] > a[2] ? "more" : "fewer"} people than {a[0]}.{" "}
              <Link href={`/cities/${citySlug(b[0], b[1])}`} className="font-semibold text-cobalt-dark underline">
                See {b[0]} on CivicGrid
              </Link>
            </div>
          ) : null}
        </div>

        <div className="mt-5 flex justify-end">
          <button type="button" onClick={next} disabled={!result} className="h-12 rounded-lg bg-cobalt px-6 font-semibold text-white hover:bg-cobalt-dark disabled:opacity-40">
            {result && !result.correct ? "See results" : "Next city"}
          </button>
        </div>
      </div>
    );
  }

  // Results
  const shareText = `I scored ${score} in Higher or lower on CivicGrid.\ncivicgrid.org/play/higher-or-lower`;
  return (
    <section aria-labelledby="result" className="relative overflow-hidden rounded-2xl border border-line px-6 pb-10 pt-12 text-center sm:px-8">
      {newBest && score >= CONFETTI_FLOOR ? <Confetti /> : null}
      <div className="relative">
        {newBest ? (
          <span className="inline-block rounded-full bg-[#f2b632] px-3 py-1 text-[12px] font-bold uppercase tracking-[0.06em] text-navy">New personal best</span>
        ) : null}
        <h2 id="result" className="mt-4 font-serif text-[40px] font-bold leading-tight text-ink sm:text-[48px]">
          {score >= 15 ? "Great run!" : score >= 5 ? "Nice run!" : "Good try!"}
        </h2>
        <p className="mt-2 text-lg text-muted">
          You got {score} in a row{score >= 15 ? ", into the close calls" : ""}.
        </p>

        <div className="my-7 flex flex-wrap justify-center gap-3">
          <Stat label="Score">{score}</Stat>
          <Stat label="Best">{Math.max(best, score)}</Stat>
        </div>

        <div className="mx-auto max-w-[440px] rounded-lg border border-dashed border-[#b9c8d9] bg-panel p-4 text-left">
          <p className="mb-1 text-[13px] font-semibold text-muted">Share your result</p>
          <pre className="whitespace-pre-wrap font-mono text-sm leading-relaxed text-ink">{shareText}</pre>
        </div>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => copyResult(shareText)} className="h-12 rounded-lg bg-cobalt px-5 font-semibold text-white hover:bg-cobalt-dark">
            {copied ? "Copied" : "Copy result"}
          </button>
          <button type="button" onClick={start} className="h-12 rounded-lg border border-cobalt px-5 font-semibold text-cobalt-dark hover:bg-panel">
            Play again
          </button>
        </div>
      </div>
    </section>
  );
}
