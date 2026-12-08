import Link from "next/link";
import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { PinCityGame, type PinCity } from "@/components/PinCityGame";
import { project } from "@/lib/albersUsa";
import { getAllCities } from "@/lib/cities";
import { OG_IMAGES } from "@/lib/og";

// Rebuild the city list at most once an hour (the same as city pages). This keeps
// the ~2 MB /cities/all fetch off every visit, and if the API was down or older
// when a build ran, the game recovers within the hour instead of the next day.
export const revalidate = 3600;

const TITLE = "Pin the City: U.S. Map Game · CivicGrid";
const DESCRIPTION = "Drop a pin where you think each U.S. city is. Closer scores higher. Five cities a game.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/play/pin-the-city", siteName: "CivicGrid", type: "website", images: OG_IMAGES },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: OG_IMAGES.map((i) => i.url) },
};

export default async function PinTheCityPage() {
  const all = await getAllCities();
  // Playable: has coordinates (from the Census Gazetteer) and falls on this map.
  // Puerto Rico and other territories are not on the Albers USA map, so they drop out here.
  const cities: PinCity[] = [];
  for (const c of all) {
    if (typeof c.latitude !== "number" || typeof c.longitude !== "number") continue;
    if (!project(c.longitude, c.latitude)) continue;
    cities.push([c.city, c.state_code, c.latitude, c.longitude, c.population ?? 0]);
  }

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <Header />
      <main id="main" className="mx-auto w-full max-w-[960px] flex-1 px-4 pb-14 pt-10 sm:px-6">
        <p className="mb-2 text-sm">
          <Link href="/play" className="text-cobalt hover:underline">Play</Link> <span className="text-muted">/ Pin the city</span>
        </p>
        <h1 className="mb-6 font-serif text-[32px] font-bold leading-[1.2] text-ink sm:text-[36px]">Pin the city</h1>
        <PinCityGame cities={cities} />
        <p className="mt-6 text-sm text-muted">
          City locations are the Census Bureau&apos;s point for each place, near its center. Distances are straight-line miles.{" "}
          <Link href="/methodology" className="text-cobalt hover:underline">How we source our data</Link>.
        </p>
        <section aria-labelledby="more" className="mt-10">
          <h2 id="more" className="mb-3 font-serif text-xl font-bold text-ink">More to explore</h2>
          <div className="flex flex-wrap gap-3 text-sm">
            <Link href="/play" className="rounded-full border border-line px-4 py-2 text-cobalt hover:bg-panel">All games</Link>
            <Link href="/states" className="rounded-full border border-line px-4 py-2 text-cobalt hover:bg-panel">Browse states</Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
