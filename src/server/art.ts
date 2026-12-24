import type { Artwork } from "@/lib/types";
import { hash, seeded } from "@/lib/utils";

/**
 * Procedural key art for titles that have no studio artwork (sample and open films).
 * Each look is "scene/palette/lettering"; the same id always draws the same picture.
 */
type Palette = [top: string, mid: string, glow: string, far: string, near: string, light: string];

const PALETTES: Record<string, Palette> = {
  ember: ["#1a0f16", "#8c2f1c", "#f0974a", "#5f2318", "#140a0b", "#ffe0ae"],
  crimson: ["#0c070b", "#4e0d18", "#d8322f", "#2f0a12", "#080506", "#ffb39a"],
  rust: ["#14110f", "#5a3524", "#c9773f", "#38231a", "#0c0908", "#ffd2a1"],
  honey: ["#231604", "#8f6014", "#f3c04d", "#573a0f", "#140d04", "#fff0be"],
  amber: ["#160d05", "#6e3e0e", "#e79c37", "#3e230a", "#0d0804", "#ffe2a8"],
  dusk: ["#10132a", "#5b3557", "#ee8562", "#2d1f3d", "#0b0a16", "#ffd3b0"],
  dawn: ["#23405f", "#7c93a8", "#f6cda3", "#3d5870", "#101c29", "#fff3dc"],
  rose: ["#2a1020", "#93405f", "#f3a6a0", "#54203a", "#170a13", "#ffe4dc"],
  violet: ["#0d0a20", "#3b2a73", "#a78be0", "#221a48", "#080714", "#e9dcff"],
  neon: ["#0a0820", "#3a1366", "#ff4f9a", "#1c1148", "#070514", "#8ff5ff"],
  abyss: ["#02060f", "#07284a", "#2f8fb8", "#051a33", "#010409", "#c9f4ff"],
  teal: ["#051319", "#0f4a52", "#6cc5b6", "#0a2f38", "#030b0e", "#e1fff5"],
  moss: ["#070d0a", "#24402c", "#9db779", "#14261b", "#040806", "#f0f7cf"],
  pewter: ["#14181d", "#475562", "#b3c0c8", "#28323b", "#0a0d10", "#f4f8fa"],
  rain: ["#0b1118", "#26425a", "#7fa6bd", "#15283a", "#060a0f", "#ffdca0"],
};

type Draw = (c: { w: number; h: number; p: Palette; r: () => number; tall: boolean }) => string;

const rect = (x: number, y: number, w: number, h: number, fill: string, extra = "") =>
  `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${fill}" ${extra}/>`;
const orb = (x: number, y: number, r: number, fill: string, extra = "") =>
  `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}" ${extra}/>`;

/** A standing figure, `s` tall, feet at (x, y). One small person gives every landscape its scale. */
const figure = (x: number, y: number, s: number, fill: string) =>
  `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(s / 100).toFixed(3)})" fill="${fill}"><circle cx="0" cy="-91" r="8.5"/><path d="M-11-80Q0-86 11-80L15-42 9-40 8 0 1 0 0-34-2 0-9 0-10-40-15-42Z"/></g>`;

/** Rolling terrain from summed sines, closed along the bottom edge. */
function ridge(w: number, h: number, base: number, amp: number, r: () => number, sharp = false) {
  const phase = [r() * 7, r() * 7, r() * 7];
  const steps = sharp ? 26 : 60;
  let d = `M0 ${h}`;
  for (let i = 0; i <= steps; i++) {
    const x = i / steps;
    const wave = Math.sin(x * 4 + phase[0]) * 0.55 + Math.sin(x * 9 + phase[1]) * 0.3 + (sharp ? (r() - 0.5) * 1.1 : Math.sin(x * 17 + phase[2]) * 0.08);
    d += `L${(x * w).toFixed(1)} ${(base - wave * amp).toFixed(1)}`;
  }
  return `${d}L${w} ${h}Z`;
}

const stars = (w: number, h: number, n: number, r: () => number, fill: string) =>
  Array.from({ length: n }, () => orb(r() * w, r() * h, 0.5 + r() * 1.5, fill, `opacity="${(0.2 + r() * 0.7).toFixed(2)}"`)).join("");

const SCENES: Record<string, Draw> = {
  dunes: ({ w, h, p, r, tall }) => {
    const x = w * (tall ? 0.5 : 0.68);
    return orb(x, h * 0.4, h * (tall ? 0.17 : 0.24), "url(#sun)") +
      `<path d="${ridge(w, h, h * 0.6, h * 0.05, r)}" fill="${p[3]}" opacity=".75"/>` +
      `<path d="${ridge(w, h, h * 0.7, h * 0.07, r)}" fill="${p[1]}" opacity=".55"/>` +
      `<path d="${ridge(w, h, h * 0.8, h * 0.05, r)}" fill="${p[3]}"/>` +
      figure(x, h * 0.79, h * 0.07, p[4]) +
      `<path d="M0 ${h}V${h * 0.86}Q${w * 0.4} ${h * 0.74} ${w} ${h * 0.84}V${h}Z" fill="${p[4]}"/>`;
  },
  city: ({ w, h, p, r, tall }) => {
    let out = orb(w * (tall ? 0.5 : 0.7), h * 0.52, h * 0.32, "url(#halo)");
    for (const [base, fill, unit, lit] of [[0.42, p[3], 0.05, 0.1], [0.56, p[4], 0.075, 0.22]] as const) {
      for (let x = -10; x < w; ) {
        const bw = h * unit * (0.7 + r() * 1.3);
        const top = h * (base + r() * 0.24);
        out += rect(x, top, bw, h - top, fill);
        for (let wy = top + 14; wy < h * 0.94; wy += 15)
          for (let wx = x + 7; wx < x + bw - 8; wx += 12)
            if (r() < lit) out += rect(wx, wy, 5, 7, p[5], `opacity="${(0.25 + r() * 0.7).toFixed(2)}"`);
        x += bw + r() * 6;
      }
    }
    for (let i = 0; i < 70; i++) {
      const x = r() * w, y = r() * h, l = 14 + r() * 40;
      out += `<path d="M${x.toFixed(0)} ${y.toFixed(0)}l${(-l * 0.18).toFixed(1)} ${l.toFixed(1)}" stroke="${p[5]}" stroke-width="1" opacity="${(0.06 + r() * 0.16).toFixed(2)}"/>`;
    }
    return out;
  },
  forest: ({ w, h, p, r, tall }) => {
    const cx = w * (tall ? 0.5 : 0.66);
    let out = orb(cx, h * 0.5, h * 0.42, "url(#halo)");
    for (const [n, fill, thick, op] of [[26, p[1], 0.012, 0.6], [16, p[3], 0.022, 0.9], [8, p[4], 0.045, 1]] as const) {
      for (let i = 0; i < n; i++) {
        const x = r() * w;
        if (thick > 0.02 && Math.abs(x - cx) < h * 0.11) continue;
        const t = h * thick * (0.7 + r() * 0.7), lean = (r() - 0.5) * 40;
        out += `<path d="M${(x - t / 2).toFixed(1)} ${h}L${(x - t / 3 + lean).toFixed(1)} 0H${(x + t / 3 + lean).toFixed(1)}L${(x + t / 2).toFixed(1)} ${h}Z" fill="${fill}" opacity="${op}"/>`;
      }
    }
    return out + `<path d="${ridge(w, h, h * 0.86, h * 0.02, r)}" fill="${p[4]}"/>` + figure(cx, h * 0.87, h * 0.13, p[4]);
  },
  ocean: ({ w, h, p, r, tall }) => {
    const x = w * (tall ? 0.5 : 0.7), horizon = h * 0.56;
    let out = orb(x, horizon - h * 0.12, h * 0.13, "url(#sun)") + rect(0, horizon, w, h - horizon, "url(#ground)");
    for (let i = 0; i < 46; i++) {
      const t = (i / 46) ** 1.5, y = horizon + 3 + t * (h - horizon), l = (20 + r() * 90) * (0.5 + t * 1.6);
      out += rect(x - l / 2 + (r() - 0.5) * h * 0.3 * (0.3 + t), y, l, 1 + t * 4, p[5], `opacity="${(0.42 * (1 - t) + 0.05).toFixed(2)}" rx="2"`);
    }
    const s = h * 0.0011;
    return out + `<g transform="translate(${x - h * 0.16} ${horizon + h * 0.045}) scale(${s})" fill="${p[4]}"><path d="M-90-8H90L66 26H-64Z"/><path d="M-34-8V-38H22V-8ZM-8-38V-96H-3V-38Z"/></g>`;
  },
  orbit: ({ w, h, p, r, tall }) => {
    const R = h * (tall ? 0.55 : 0.85), x = w * (tall ? 0.5 : 0.72), y = h * (tall ? 1.02 : 1.2);
    return stars(w, h * 0.8, 130, r, p[5]) + orb(x, y - R * 0.96, h * 0.3, "url(#halo)") +
      orb(x, y, R * 1.004, p[5]) + orb(x, y + R * 0.003, R, "url(#planet)") +
      orb(w * (tall ? 0.24 : 0.42), h * 0.24, h * 0.035, p[2]) +
      `<g transform="translate(${x - h * 0.05} ${h * (tall ? 0.33 : 0.22)}) rotate(-18) scale(${h * 0.0012})" fill="${p[5]}"><rect x="-14" y="-26" width="28" height="52" rx="7"/><rect x="-92" y="-15" width="70" height="30" opacity=".7"/><rect x="22" y="-15" width="70" height="30" opacity=".7"/></g>`;
  },
  peaks: ({ w, h, p, r, tall }) => {
    const x = w * (tall ? 0.5 : 0.66);
    return stars(w, h * 0.35, 40, r, p[5]) + orb(x, h * 0.44, h * 0.34, "url(#halo)") +
      `<path d="M${x - h * 0.52} ${h}L${x - h * 0.06} ${h * 0.27}L${x} ${h * 0.21}L${x + h * 0.07} ${h * 0.31}L${x + h * 0.56} ${h}Z" fill="${p[3]}"/>` +
      `<path d="M${x} ${h * 0.21}L${x + h * 0.07} ${h * 0.31}L${x + h * 0.56} ${h}H${x + h * 0.12}L${x + h * 0.03} ${h * 0.6}L${x + h * 0.05} ${h * 0.42}Z" fill="${p[2]}" opacity=".5"/>` +
      `<path d="${ridge(w, h, h * 0.68, h * 0.09, r, true)}" fill="${p[1]}" opacity=".7"/>` +
      `<path d="${ridge(w, h, h * 0.8, h * 0.06, r, true)}" fill="${p[4]}"/>` + figure(x - h * 0.14, h * 0.8, h * 0.055, p[4]);
  },
  corridor: ({ w, h, p, tall }) => {
    const x = w * (tall ? 0.5 : 0.68), y = h * 0.5;
    let out = rect(0, 0, w, h, p[4]);
    for (let i = 0; i < 8; i++) {
      const k = 0.7 ** i, rw = (tall ? h * 0.95 : w * 1.45) * k, rh = h * 1.15 * k;
      out += rect(x - rw / 2, y - rh / 2, rw, rh, i % 2 ? p[3] : p[1], `opacity="${(0.4 + i * 0.075).toFixed(2)}"`) +
        rect(x - rh * 0.13, y - rh / 2 + rh * 0.02, rh * 0.26, rh * 0.012, p[5], 'opacity=".85"');
    }
    const door = h * 0.17;
    return out + orb(x, y, h * 0.4, "url(#halo)") + rect(x - door * 0.32, y - door * 0.45, door * 0.64, door * 1.1, p[5]) +
      `<path d="M${x - door * 0.32} ${y + door * 0.65}L${x - h * 0.2} ${h}H${x + h * 0.2}L${x + door * 0.32} ${y + door * 0.65}Z" fill="${p[2]}" opacity=".22"/>` +
      figure(x, y + h * 0.2, h * 0.19, p[4]);
  },
  house: ({ w, h, p, r, tall }) => {
    const x = w * (tall ? 0.5 : 0.68), y = h * 0.72, s = h * 0.0021;
    return stars(w, h * 0.4, 50, r, p[5]) + orb(x + h * 0.14, h * 0.27, h * 0.085, "url(#sun)") + orb(x, y - h * 0.1, h * 0.32, "url(#halo)") +
      `<path d="${ridge(w, h, h * 0.7, h * 0.04, r)}" fill="${p[3]}"/>` +
      `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-78 10V-70L-96-66-34-124 28-70V-92L58-116 88-92V10Z" fill="${p[4]}"/><g fill="${p[5]}"><path d="M-56-52h16v26h-16zM-24-52h16v26h-16zM48-76h18v24h-18z"/><path d="M48-36h18v24h-18z" opacity=".5"/><path d="M-16-14h18V10h-18z" opacity=".8"/></g></g>` +
      `<path d="${ridge(w, h, h * 0.77, h * 0.015, r)}" fill="${p[4]}"/>`;
  },
  road: ({ w, h, p, r, tall }) => {
    const x = w * (tall ? 0.5 : 0.66), y = h * 0.58;
    return orb(x, y - h * 0.03, h * 0.19, "url(#sun)") + `<path d="${ridge(w, h, y - h * 0.01, h * 0.02, r)}" fill="${p[3]}"/>` +
      rect(0, y + h * 0.01, w, h, "url(#ground)") +
      `<path d="M${x - 3} ${y + h * 0.01}L${x - h * 0.42} ${h}H${x + h * 0.42}L${x + 3} ${y + h * 0.01}Z" fill="${p[4]}"/>` +
      [0.03, 0.08, 0.16, 0.28].map((t, i) => `<path d="M${x - 1 - i * 1.6} ${y + h * t}h${2 + i * 3.2}l${1 + i} ${h * (0.02 + i * 0.022)}h${-4 - i * 5.2}Z" fill="${p[5]}" opacity=".8"/>`).join("") +
      [0, 1, 2, 3].map((i) => { const k = 1.75 ** i, px = x + h * 0.075 * k, ph = h * 0.055 * k; return `<path d="M${px} ${y + h * 0.012 * k}V${y - ph}M${px - ph * 0.17} ${y - ph * 0.86}H${px + ph * 0.17}" stroke="${p[4]}" stroke-width="${1.6 + i * 1.7}"/>`; }).join("") +
      figure(x - h * 0.05, h * 0.75, h * 0.13, p[4]);
  },
  storm: ({ w, h, p, r, tall }) => {
    const x = w * (tall ? 0.52 : 0.68);
    const clouds = [0.12, 0.2, 0.29].map((cy, layer) => Array.from({ length: 15 }, () =>
      orb(r() * w, h * (cy + (r() - 0.5) * 0.12), h * (0.08 + r() * 0.1), [p[1], p[3], p[1]][layer], 'opacity=".55"')).join("")).join("");
    return orb(x, h * 0.42, h * 0.42, "url(#halo)") + clouds +
      `<path d="M${x} ${h * 0.3}l${-h * 0.05} ${h * 0.15}h${h * 0.045}l${-h * 0.06} ${h * 0.21}l${h * 0.12} ${-h * 0.25}h${-h * 0.045}l${h * 0.05} ${-h * 0.11}Z" fill="${p[5]}"/>` +
      `<path d="${ridge(w, h, h * 0.72, h * 0.05, r)}" fill="${p[3]}"/><path d="${ridge(w, h, h * 0.83, h * 0.03, r)}" fill="${p[4]}"/>` +
      figure(x - h * 0.02, h * 0.84, h * 0.07, p[4]);
  },
  monolith: ({ w, h, p, r, tall }) => {
    const x = w * (tall ? 0.5 : 0.69), b = h * 0.16;
    return orb(x, h * 0.42, h * 0.45, "url(#halo)") + orb(x, h * 0.42, h * 0.245, "none", `stroke="${p[5]}" stroke-width="${h * 0.003}" opacity=".7"`) +
      `<path d="M${x - b / 2} ${h * 0.8}V${h * 0.14}L${x + b * 0.2} ${h * 0.1}V${h * 0.8}Z" fill="${p[4]}"/><path d="M${x + b * 0.2} ${h * 0.1}L${x + b / 2} ${h * 0.15}V${h * 0.8}H${x + b * 0.2}Z" fill="${p[2]}" opacity=".7"/>` +
      `<path d="${ridge(w, h, h * 0.78, h * 0.02, r)}" fill="${p[3]}"/><path d="${ridge(w, h, h * 0.87, h * 0.02, r)}" fill="${p[4]}"/>` +
      figure(x - h * 0.15, h * 0.87, h * 0.09, p[4]);
  },
  bloom: ({ w, h, p, r, tall }) => {
    const x = w * (tall ? 0.5 : 0.68);
    const petals = Array.from({ length: 46 }, () => `<ellipse cx="${(r() * w).toFixed(0)}" cy="${(r() * h).toFixed(0)}" rx="${(3 + r() * 8).toFixed(1)}" ry="${(2 + r() * 3).toFixed(1)}" fill="${r() > 0.5 ? p[2] : p[5]}" opacity="${(0.3 + r() * 0.6).toFixed(2)}" transform="rotate(${(r() * 90).toFixed(0)} ${w / 2} ${h / 2})"/>`).join("");
    const g = h * 0.0024;
    return orb(x, h * 0.42, h * 0.25, "url(#sun)") + `<path d="${ridge(w, h, h * 0.68, h * 0.05, r)}" fill="${p[3]}"/>` +
      `<g transform="translate(${x} ${h * 0.8}) scale(${g})" fill="${p[4]}"><path d="M-104-128Q0-108 104-128L98-108H-98ZM-82-92H82V-80H-82ZM-66-108H-52L-56 6H-72ZM52-108H66L72 6H56Z"/></g>` +
      `<path d="${ridge(w, h, h * 0.82, h * 0.02, r)}" fill="${p[4]}"/>` + figure(x, h * 0.83, h * 0.12, p[4]) + petals;
  },
  stage: ({ w, h, p, r, tall }) => {
    const x = w * (tall ? 0.5 : 0.68), floor = h * 0.78;
    const folds = Array.from({ length: Math.ceil(w / 34) }, (_, i) => rect(i * 34, 0, 34, floor, i % 2 ? p[1] : p[3], `opacity="${(0.55 + r() * 0.35).toFixed(2)}"`)).join("");
    return folds + rect(0, floor, w, h - floor, p[4]) +
      [-0.26, 0, 0.26].map((o) => `<path d="M${x + h * o * 1.4 - 8} ${-h * 0.05}h16L${x + h * o * 0.2 + h * 0.15} ${floor + h * 0.05}H${x + h * o * 0.2 - h * 0.15}Z" fill="${p[5]}" opacity=".17"/>`).join("") +
      `<ellipse cx="${x}" cy="${floor + h * 0.06}" rx="${h * 0.23}" ry="${h * 0.035}" fill="${p[2]}" opacity=".75"/>` +
      figure(x, floor + h * 0.065, h * 0.28, p[4]);
  },
};

export type ArtFormat = "poster" | "backdrop";

export function renderArt(id: string, scene: string, palette: string, format: ArtFormat) {
  const p = PALETTES[palette];
  const draw = SCENES[scene];
  if (!p || !draw) return null;
  const tall = format === "poster";
  const [w, h] = tall ? [600, 900] : [1600, 900];
  const body = draw({ w, h, p, r: seeded(hash(id + format)), tall });
  const radial = (name: string, a: string, b: string, extra = "") =>
    `<radialGradient id="${name}" ${extra}><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"><defs>` +
    `<linearGradient id="sky" x2="0" y2="1"><stop offset="0" stop-color="${p[0]}"/><stop offset=".42" stop-color="${p[1]}"/><stop offset=".68" stop-color="${p[2]}"/><stop offset="1" stop-color="${p[3]}"/></linearGradient>` +
    `<linearGradient id="ground" x2="0" y2="1"><stop offset="0" stop-color="${p[1]}"/><stop offset="1" stop-color="${p[4]}"/></linearGradient>` +
    `<linearGradient id="sun" x2="0" y2="1"><stop offset="0" stop-color="${p[5]}"/><stop offset="1" stop-color="${p[2]}"/></linearGradient>` +
    radial("planet", p[1], p[4], 'cx=".5" cy=".12" r=".7"') +
    `<radialGradient id="halo"><stop offset="0" stop-color="${p[5]}" stop-opacity=".8"/><stop offset=".45" stop-color="${p[2]}" stop-opacity=".35"/><stop offset="1" stop-color="${p[2]}" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="vig" r=".8"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></radialGradient>` +
    `</defs>${rect(0, 0, w, h, "url(#sky)")}${body}${rect(0, 0, w, h, "url(#vig)")}</svg>`;
}

export function artwork(id: string, look: string): Artwork {
  const [scene, palette, lettering] = look.split("/");
  const url = (f: ArtFormat) => `/art/${scene}/${palette}/${f}/${id}`;
  return { poster: url("poster"), backdrop: url("backdrop"), tint: PALETTES[palette][1], lettering: lettering as Artwork["lettering"] };
}
