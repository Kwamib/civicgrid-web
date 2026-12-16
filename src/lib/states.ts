import { getAllCities, type City } from "@/lib/cities";

export type StateSummary = {
  state_code: string;
  state_name: string;
  city_count: number;
  total_population: number;
  top_cities: City[];
  /** Every city in the state, A to Z, so each one gets a plain link. */
  all_cities: Pick<City, "id" | "city" | "state_code">[];
};

export const TOP_CITIES_LIMIT = 20;

export async function getAllStates(): Promise<StateSummary[]> {
  const cities = await getAllCities();
  if (cities.length === 0) return [];

  const byState = new Map<string, City[]>();
  for (const c of cities) {
    if (!c.state_code) continue;
    const arr = byState.get(c.state_code);
    if (arr) arr.push(c);
    else byState.set(c.state_code, [c]);
  }

  const summaries: StateSummary[] = [];
  for (const [code, rows] of byState) {
    let total_population = 0;

    for (const row of rows) {
      total_population += row.population || 0;
    }

    const top_cities = [...rows]
      .sort((a, b) => (b.population || 0) - (a.population || 0))
      .slice(0, TOP_CITIES_LIMIT);

    const all_cities = [...rows]
      .sort((a, b) => a.city.localeCompare(b.city, "en-US"))
      .map((c) => ({ id: c.id, city: c.city, state_code: c.state_code }));

    summaries.push({
      state_code: code,
      state_name: rows[0].state_name || code,
      city_count: rows.length,
      total_population,
      top_cities,
      all_cities,
    });
  }

  summaries.sort((a, b) => b.city_count - a.city_count);
  return summaries;
}

export async function getStateBySlug(slug: string): Promise<StateSummary | null> {
  const { stateSlug } = await import("@/lib/slug");
  const states = await getAllStates();
  return states.find((s) => stateSlug(s.state_name) === slug) ?? null;
}
