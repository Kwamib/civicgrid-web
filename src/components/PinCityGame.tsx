"use client";

import Link from "next/link";
import { useRef, useState, useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import { MAP_HEIGHT, MAP_WIDTH, invert, milesBetween, project } from "@/lib/albersUsa";
import { US_NATION_PATH, US_STATE_BORDERS_PATH } from "@/lib/us-map-paths";
import { citySlug } from "@/lib/slug";
import { Confetti } from "@/components/Confetti";

/** Compact row the server sends: [city, state code, latitude, longitude, population]. */
export type PinCity = [name: string, state: string, lat: number, lon: number, population: number];

type Mode = "big" | "all";
type Phase = "start" | "playing" | "done";
type Pt = [number, number];
type Round = { city: PinCity; guessXY: Pt; miles: number; points: number };

const ROUNDS = 5;
const BIG_CITY = 100_000;
const CLOSE_MILES = 100;
const MODE_LABEL: Record<Mode, string> = { big: "Big cities", all: "All cities" };

/** 1,000 points for a perfect pin, about 670 at 100 miles, about 135 at 500. */
function pointsFor(miles: number): number {
  return Math.round(1000 * Math.exp(-miles / 250));
}

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function formatMiles(m: number): string {
  return m < 10 ? m.toFixed(1) : Math.round(m).toLocaleString("en-US");
}

// Browser storage is a convenience only: it can be missing or blocked.
const bestKey = (m: Mode) => `cg-pin-best-${m}`;
function readBestRaw(m: Mode): string | null {
  try {
    return window.localStorage.getItem(bestKey(m));
  } catch {
    return null;
  }
}
function writeBest(m: Mode, n: number) {
  try {
    window.localStorage.setItem(bestKey(m), String(n));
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

export function PinCityGame({ cities }: { cities: PinCity[] }) {
  const [phase, setPhase] = useState<Phase>("start");
  const [mode, setMode] = useState<Mode>("big");
  const [queue, setQueue] = useState<PinCity[]>([]);
  const [rounds, setRounds] = useState<Round[]>([]);
  const [pin, setPin] = useState<Pt | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [newBest, setNewBest] = useState(false);
  const [copied, setCopied] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const bigBestRaw = useSyncExternalStore(noSubscribe, () => readBestRaw("big"), () => null);
  const allBestRaw = useSyncExternalStore(noSubscribe, () => readBestRaw("all"), () => null);

  const big = cities.filter((c) => c[4] >= BIG_CITY);

  if (cities.length < ROUNDS) {
    return (
      <section className="rounded-xl border border-line p-6 sm:p-8">
        <p className="text-muted">City locations are not available right now. Please try again in a few minutes.</p>
      </section>
    );
  }

  function start(m: Mode) {
    const pool = m === "big" && big.length >= ROUNDS ? big : cities;
    setMode(m);
    setQueue(shuffle(pool).slice(0, ROUNDS));
    setRounds([]);
    setPin(null);
    setRevealed(false);
    setNewBest(false);
    setCopied(false);
    setPhase("playing");
  }

  function onMapClick(e: MouseEvent<SVGSVGElement>) {
    if (revealed || !svgRef.current) return;
    // Screen pixels to map units, whatever size the map is drawn at.
    const ctm = svgRef.current.getScreenCTM();
    if (!ctm) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    setPin([p.x, p.y]);
  }

  function lockIn() {
    if (!pin || revealed) return;
    const city = queue[rounds.length];
    const miles = milesBetween(invert(pin[0], pin[1]), [city[3], city[2]]);
    setRounds((r) => [...r, { city, guessXY: pin, miles, points: pointsFor(miles) }]);
    setRevealed(true);
  }

  function next() {
    if (rounds.length < ROUNDS) {
      setPin(null);
      setRevealed(false);
      return;
    }
    const total = rounds.reduce((s, r) => s + r.points, 0);
    const best = Number(readBestRaw(mode)) || 0;
    if (total > best) {
      writeBest(mode, total);
      setNewBest(true);
    }
    setPhase("done");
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
    const bigBest = Number(bigBestRaw) || 0;
    const allBest = Number(allBestRaw) || 0;
    return (
      <section aria-labelledby="start" className="rounded-xl border border-line p-6 sm:p-8">
        <h2 id="start" className="font-serif text-[26px] font-bold text-ink">How to play</h2>
        <p className="mt-2 text-muted">
          You get {ROUNDS} cities. Click the map where you think each one is, then lock in your guess. The closer your pin, the more points,
          up to 1,000 a round. Land all {ROUNDS} within {CLOSE_MILES} miles for a perfect game.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <button type="button" onClick={() => start("big")} className="rounded-lg bg-cobalt px-5 py-4 text-left text-white hover:bg-cobalt-dark">
            <span className="block text-lg font-semibold">Big cities</span>
            <span className="block text-sm text-white/80">100,000 people or more{bigBest ? `, best ${bigBest.toLocaleString("en-US")}` : ""}</span>
          </button>
          <button type="button" onClick={() => start("all")} className="rounded-lg border border-cobalt px-5 py-4 text-left text-cobalt-dark hover:bg-panel">
            <span className="block text-lg font-semibold">All cities</span>
            <span className="block text-sm text-muted">Any of {cities.length.toLocaleString("en-US")} cities{allBest ? `, best ${allBest.toLocaleString("en-US")}` : ""}</span>
          </button>
        </div>
      </section>
    );
  }

  const total = rounds.reduce((s, r) => s + r.points, 0);

  if (phase === "playing") {
    const index = revealed ? rounds.length - 1 : rounds.length;
    const city = queue[index];
    const last = revealed ? rounds[rounds.length - 1] : null;
    const truth = project(city[3], city[2]);
    return (
      <>
        <div className="mb-5 flex flex-wrap gap-3">
          <Stat label="Score">{total.toLocaleString("en-US")}</Stat>
          <Stat label="City">
            {index + 1} <span className="text-base font-normal text-muted">of {ROUNDS}</span>
          </Stat>
        </div>

        <section aria-labelledby="question" className="rounded-xl border border-line p-4 sm:p-6">
          <p className="text-sm text-muted">Where is</p>
          <h2 id="question" className="mb-4 mt-1 font-serif text-[30px] font-bold text-ink sm:text-[36px]">
            {city[0]}, {city[1]}?
          </h2>

          <svg
            ref={svgRef}
            viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
            onClick={onMapClick}
            role="img"
            aria-label={`Map of the United States. Click where you think ${city[0]}, ${city[1]} is.`}
            className={`h-auto w-full select-none rounded-lg bg-[#f3f7fb] ${revealed ? "" : "cursor-crosshair"}`}
          >
            <path d={US_NATION_PATH} fill="#ffffff" stroke="#9fb3c8" strokeWidth={1} />
            <path d={US_STATE_BORDERS_PATH} fill="none" stroke="#c9d6e3" strokeWidth={0.8} strokeLinejoin="round" />
            {last && truth ? (
              <line x1={last.guessXY[0]} y1={last.guessXY[1]} x2={truth[0]} y2={truth[1]} stroke="#102840" strokeWidth={2} strokeDasharray="6 5" />
            ) : null}
            {pin ? <circle cx={pin[0]} cy={pin[1]} r={8} fill="#0869ee" stroke="#ffffff" strokeWidth={2.5} /> : null}
            {revealed && truth ? <circle cx={truth[0]} cy={truth[1]} r={8} fill="#e0592a" stroke="#ffffff" strokeWidth={2.5} /> : null}
          </svg>
          <p className="mt-2 text-[13px] text-muted">
            <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-cobalt align-middle" /> Your pin
            {revealed ? (
              <>
                <span className="ml-4 mr-1 inline-block h-2.5 w-2.5 rounded-full bg-[#e0592a] align-middle" /> {city[0]}
              </>
            ) : null}
            <span className="ml-4">Alaska and Hawaii are in the lower left.</span>
          </p>

          <div aria-live="polite">
            {last ? (
              <div
                className={`mt-4 rounded-lg border px-4 py-3 text-[15px] ${
                  last.miles <= CLOSE_MILES ? "border-[#b7dfc4] bg-[#eef8f1] text-[#14532d]" : "border-[#f5c9ab] bg-[#fff4ed] text-[#7c2d12]"
                }`}
              >
                {formatMiles(last.miles)} miles away: {last.points.toLocaleString("en-US")} points.{" "}
                <Link href={`/cities/${citySlug(city[0], city[1])}`} className="font-semibold text-cobalt-dark underline">
                  See {city[0]} on CivicGrid
                </Link>
              </div>
            ) : null}
          </div>

          <div className="mt-4 flex justify-end">
            {revealed ? (
              <button type="button" onClick={next} className="h-12 rounded-lg bg-cobalt px-6 font-semibold text-white hover:bg-cobalt-dark">
                {rounds.length < ROUNDS ? "Next city" : "See results"}
              </button>
            ) : (
              <button type="button" onClick={lockIn} disabled={!pin} className="h-12 rounded-lg bg-cobalt px-6 font-semibold text-white hover:bg-cobalt-dark disabled:opacity-40">
                {pin ? "Lock in guess" : "Click the map to drop a pin"}
              </button>
            )}
          </div>
        </section>
      </>
    );
  }

  // Results
  const perfect = rounds.every((r) => r.miles <= CLOSE_MILES);
  const closest = Math.min(...rounds.map((r) => r.miles));
  const shareText = `I scored ${total.toLocaleString("en-US")} of ${(ROUNDS * 1000).toLocaleString("en-US")} in Pin the city (${MODE_LABEL[mode]}) on CivicGrid.\ncivicgrid.org/play/pin-the-city`;

  return (
    <section aria-labelledby="result" className="relative overflow-hidden rounded-2xl border border-line px-6 pb-10 pt-12 text-center sm:px-8">
      {perfect ? <Confetti /> : null}
      <div className="relative">
        {newBest ? (
          <span className="inline-block rounded-full bg-[#f2b632] px-3 py-1 text-[12px] font-bold uppercase tracking-[0.06em] text-navy">New personal best</span>
        ) : null}
        <h2 id="result" className="mt-4 font-serif text-[40px] font-bold leading-tight text-ink sm:text-[48px]">
          {perfect ? "Perfect game!" : total >= 3000 ? "Great job!" : "Nice try!"}
        </h2>
        <p className="mt-2 text-lg text-muted">
          {perfect
            ? `All ${ROUNDS} pins within ${CLOSE_MILES} miles.`
            : `You scored ${total.toLocaleString("en-US")} of ${(ROUNDS * 1000).toLocaleString("en-US")}.`}
        </p>

        <div className="my-7 flex flex-wrap justify-center gap-3">
          <Stat label="Score">{total.toLocaleString("en-US")}</Stat>
          <Stat label="Closest">{formatMiles(closest)} mi</Stat>
        </div>

        <div className="mx-auto mb-6 max-w-[480px] rounded-lg border border-line text-left">
          <h3 className="border-b border-line bg-panel px-4 py-2 text-[13px] font-semibold uppercase tracking-[0.06em] text-muted">Your pins</h3>
          <ul>
            {rounds.map((r) => (
              <li key={`${r.city[0]}-${r.city[1]}`} className="flex justify-between gap-4 border-b border-line px-4 py-2 text-[15px] last:border-b-0">
                <Link href={`/cities/${citySlug(r.city[0], r.city[1])}`} className="text-cobalt-dark hover:underline">
                  {r.city[0]}, {r.city[1]}
                </Link>
                <span className="text-muted">
                  {formatMiles(r.miles)} mi · <span className="font-semibold text-ink">{r.points}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mx-auto max-w-[440px] rounded-lg border border-dashed border-[#b9c8d9] bg-panel p-4 text-left">
          <p className="mb-1 text-[13px] font-semibold text-muted">Share your result</p>
          <pre className="whitespace-pre-wrap font-mono text-sm leading-relaxed text-ink">{shareText}</pre>
        </div>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => copyResult(shareText)} className="h-12 rounded-lg bg-cobalt px-5 font-semibold text-white hover:bg-cobalt-dark">
            {copied ? "Copied" : "Copy result"}
          </button>
          <button type="button" onClick={() => start(mode)} className="h-12 rounded-lg border border-cobalt px-5 font-semibold text-cobalt-dark hover:bg-panel">
            Play again
          </button>
          <button
            type="button"
            onClick={() => start(mode === "big" ? "all" : "big")}
            className="h-12 rounded-lg border border-line px-5 text-ink hover:bg-panel"
          >
            Try {mode === "big" ? "all cities" : "big cities"}
          </button>
        </div>
      </div>
    </section>
  );
}
