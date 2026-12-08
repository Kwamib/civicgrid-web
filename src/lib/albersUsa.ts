/**
 * The U.S. map projection, ported from d3-geo's geoAlbersUsa so the game needs no
 * map library at runtime. Same numbers as geoAlbersUsa().scale(1300).translate([487.5, 305]),
 * which is the projection us-atlas used to pre-project the map outlines (975 x 610).
 *
 * Lower 48 in Albers equal-area, with Alaska (shrunk to 0.35x) and Hawaii as insets
 * in the lower left. Puerto Rico and other territories are not on this map.
 * Checked point-for-point against d3-geo for every CivicGrid city with coordinates.
 */

export const MAP_WIDTH = 975;
export const MAP_HEIGHT = 610;

const RAD = Math.PI / 180;
const EPS = 1e-6;
const K = 1300;
const TX = 487.5;
const TY = 305;

type Pt = [number, number];
type Box = [x0: number, y0: number, x1: number, y1: number];

/** A conic equal-area projection (d3-geo's conicEqualArea), forward and inverse. */
function conic(rotate: number, center: Pt, parallels: Pt, k: number, translate: Pt, clip: Box) {
  const y0 = parallels[0] * RAD;
  const y1 = parallels[1] * RAD;
  const sy0 = Math.sin(y0);
  const n = (sy0 + Math.sin(y1)) / 2;
  const c = 1 + sy0 * (2 * n - sy0);
  const r0 = Math.sqrt(c) / n;

  const raw = (x: number, y: number): Pt => {
    const r = Math.sqrt(c - 2 * n * Math.sin(y)) / n;
    const a = x * n;
    return [r * Math.sin(a), r0 - r * Math.cos(a)];
  };
  const rawInvert = (x: number, y: number): Pt => {
    const r0y = r0 - y;
    let l = Math.atan2(x, Math.abs(r0y)) * Math.sign(r0y);
    if (r0y * n < 0) l -= Math.PI * Math.sign(x) * Math.sign(r0y);
    return [l / n, Math.asin((c - (x * x + r0y * r0y) * n * n) / (2 * n))];
  };

  // Shift so that `center` lands on `translate`, as d3's projection.center does.
  const cp = raw(center[0] * RAD, center[1] * RAD);
  const dx = translate[0] - k * cp[0];
  const dy = translate[1] + k * cp[1];

  const wrap = (l: number) => (l > Math.PI ? l - 2 * Math.PI : l < -Math.PI ? l + 2 * Math.PI : l);

  return {
    clip,
    forward(lon: number, lat: number): Pt {
      const p = raw(wrap((lon + rotate) * RAD), lat * RAD);
      return [dx + k * p[0], dy - k * p[1]];
    },
    invert(x: number, y: number): Pt {
      const p = rawInvert((x - dx) / k, (dy - y) / k);
      return [wrap(p[0]) / RAD - rotate, p[1] / RAD];
    },
  };
}

const lower48 = conic(96, [-0.6, 38.7], [29.5, 45.5], K, [TX, TY], [TX - 0.455 * K, TY - 0.238 * K, TX + 0.455 * K, TY + 0.238 * K]);
const alaska = conic(154, [-2, 58.5], [55, 65], K * 0.35, [TX - 0.307 * K, TY + 0.201 * K], [
  TX - 0.425 * K + EPS, TY + 0.12 * K + EPS, TX - 0.214 * K - EPS, TY + 0.234 * K - EPS,
]);
const hawaii = conic(157, [-3, 19.9], [8, 18], K, [TX - 0.205 * K, TY + 0.212 * K], [
  TX - 0.214 * K + EPS, TY + 0.166 * K + EPS, TX - 0.115 * K - EPS, TY + 0.234 * K - EPS,
]);

const inside = ([x, y]: Pt, b: Box) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];

/** Longitude and latitude to map x and y, or null when the point is off this map. */
export function project(lon: number, lat: number): Pt | null {
  for (const p of [lower48, alaska, hawaii]) {
    const xy = p.forward(lon, lat);
    if (inside(xy, p.clip)) return xy;
  }
  return null;
}

/** Map x and y back to longitude and latitude (which inset depends on where you clicked). */
export function invert(x: number, y: number): Pt {
  const u = (x - TX) / K;
  const v = (y - TY) / K;
  const p =
    v >= 0.12 && v < 0.234 && u >= -0.425 && u < -0.214
      ? alaska
      : v >= 0.166 && v < 0.234 && u >= -0.214 && u < -0.115
        ? hawaii
        : lower48;
  return p.invert(x, y);
}

/** Great-circle distance in miles (haversine). */
export function milesBetween(a: Pt, b: Pt): number {
  const [lon1, lat1] = a;
  const [lon2, lat2] = b;
  const dLat = (lat2 - lat1) * RAD;
  const dLon = (lon2 - lon1) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * 3958.8 * Math.asin(Math.min(1, Math.sqrt(h)));
}
