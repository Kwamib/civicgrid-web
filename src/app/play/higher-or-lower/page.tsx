import Link from "next/link";
import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { HigherLowerGame, type GameCity } from "@/components/HigherLowerGame";
import { getAllCities } from "@/lib/cities";
import { OG_IMAGES } from "@/lib/og";

// Rebuild the city list at most once an hour (the same as city pages). This keeps
// the ~2 MB /cities/all fetch off every visit, and if the API was down or older
// when a build ran, the game recovers within the hour instead of the next day.
export const revalidate = 3600;

const TITLE = "Higher or Lower: U.S. City Populations · CivicGrid";
const DESCRIPTION = "Two U.S. cities. Which has more people? One wrong answer ends the run.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/play/higher-or-lower", siteName: "CivicGrid", type: "website", images: OG_IMAGES },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: OG_IMAGES.map((i) => i.url) },
};

export default async function HigherLowerPage() {
  const all = await getAllCities();
  // Only cities with a known, nonzero population can be played.
  const cities: GameCity[] = all
    .filter((c) => typeof c.population === "number" && c.population > 0)
    .map((c) => [c.city, c.state_code, c.population as number]);

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <Header />
      <main id="main" className="mx-auto w-full max-w-[860px] flex-1 px-4 pb-14 pt-10 sm:px-6">
        <p className="mb-2 text-sm">
          <Link href="/play" className="text-cobalt hover:underline">Play</Link> <span className="text-muted">/ Higher or lower</span>
        </p>
        <h1 className="mb-6 font-serif text-[32px] font-bold leading-[1.2] text-ink sm:text-[36px]">Higher or lower</h1>
        <HigherLowerGame cities={cities} />
        <p className="mt-6 text-sm text-muted">
          Populations come from CivicGrid&apos;s city data. <Link href="/methodology" className="text-cobalt hover:underline">How we source it</Link>.
        </p>
        <section aria-labelledby="more" className="mt-10">
          <h2 id="more" className="mb-3 font-serif text-xl font-bold text-ink">More to explore</h2>
          <div className="flex flex-wrap gap-3 text-sm">
            <Link href="/play" className="rounded-full border border-line px-4 py-2 text-cobalt hover:bg-panel">All games</Link>
            <Link href="/compare" className="rounded-full border border-line px-4 py-2 text-cobalt hover:bg-panel">Compare two cities</Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
