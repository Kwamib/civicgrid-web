import type { MetadataRoute } from "next";
import { getAllCities } from "@/lib/cities";
import { citySlug, stateSlug } from "@/lib/slug";

const BASE = "https://www.civicgrid.org";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const cities = await getAllCities();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${BASE}/`, changeFrequency: "weekly", priority: 1.0 },
    { url: `${BASE}/compare`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE}/play`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${BASE}/play/capitals`, changeFrequency: "yearly", priority: 0.6 },
    { url: `${BASE}/play/higher-or-lower`, changeFrequency: "yearly", priority: 0.6 },
    { url: `${BASE}/play/pin-the-city`, changeFrequency: "yearly", priority: 0.6 },
    { url: `${BASE}/states`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${BASE}/developers`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${BASE}/methodology`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${BASE}/terms`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${BASE}/privacy`, changeFrequency: "yearly", priority: 0.3 },
  ];

  // lastModified = when the city's record really last changed or was checked,
  // never "now": a date that moves on every build teaches Google to ignore it.
  const cityRoutes: MetadataRoute.Sitemap = cities.map((c) => {
    const lastModified = latestDate(c.leader_last_verified_at, c.last_checked_at);
    return {
      url: `${BASE}/cities/${citySlug(c.city, c.state_code)}`,
      ...(lastModified ? { lastModified } : {}),
      changeFrequency: "monthly",
      priority: 0.6,
    };
  });

  const stateNames = new Map<string, string>();
  for (const c of cities) {
    if (c.state_name && !stateNames.has(c.state_code)) {
      stateNames.set(c.state_code, c.state_name);
    }
  }
  const stateRoutes: MetadataRoute.Sitemap = [...stateNames.values()].map((name) => ({
    url: `${BASE}/states/${stateSlug(name)}`,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  // Compare pages (/compare/a/vs/b) stay on the site but are left out of the
  // sitemap: auto-generated pairs are the kind of page Google declines to index.
  return [...staticRoutes, ...stateRoutes, ...cityRoutes];
}

/** The later of two ISO dates, or undefined when neither is a real date. */
function latestDate(...values: (string | null | undefined)[]): Date | undefined {
  const times = values
    .map((v) => (v ? Date.parse(v) : NaN))
    .filter((t) => Number.isFinite(t));
  return times.length ? new Date(Math.max(...times)) : undefined;
}
