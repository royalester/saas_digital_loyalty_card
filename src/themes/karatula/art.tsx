import { useId } from "react";
import type { Emblem } from "@/config/shop-templates";

const INK = "#13203f";
const Star = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M0-10 3-3 10-3 4.500 2 6.500 9 0 5-6.500 9-4.500 2-10-3-3-3z" fill="#ffd52e" />
);
const Curl = ({ x, y, f }: { x: number; y: number; f: number }) => (
  <g transform={`translate(${x} ${y}) scale(${f} 1)`} fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round">
    <path d="M0 0c22 0 38-4 46-14 6-9-6-16-11-8-3 6 4 9 7 5" />
    <path d="M4 7c20 1 34-1 48-8" stroke="#58bdf0" />
  </g>
);
const rays = Array.from({ length: 18 }, (_, i) => {
  const at = (deg: number) => `${(160 + 520 * Math.cos((deg * Math.PI) / 180)).toFixed(1)} ${(175 + 520 * Math.sin((deg * Math.PI) / 180)).toFixed(1)}`;
  return `M160 175L${at(i * 20)}L${at(i * 20 + 10)}z`;
}).join("");

/** Splits a shop name into one or two balanced lines. */
export function signLines(name: string): string[] {
  const words = name.toUpperCase().split(/\s+/);
  if (words.length === 1) return words;
  let best = [name.toUpperCase()], width = Infinity;
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const w = Math.max(...lines.map((l) => l.length));
    if (w < width) [best, width] = [lines, w];
  }
  return best;
}
const fit = (text: string, max: number) => Math.min(max, Math.floor(284 / (text.length * 0.8)));

/** With a logo, the sign grows by a band at the top holding the logo on a round enamel plate. */
export function Sign({ name, logo }: { name: string; logo?: string }) {
  const arc = useId(), plate = useId();
  const lift = logo ? 62 : 0;
  const [top, bottom] = signLines(name) as [string, string?];
  const s1 = fit(top, 52), s2 = bottom ? fit(bottom, 50) : 0;
  const y = bottom ? 82 : 112;
  return (
    <svg className="sign" viewBox={`0 0 320 ${184 + lift}`} role="img" aria-label={name}>
      <rect width="320" height={184 + lift} fill="var(--ac)" />
      {logo && (<>
        <clipPath id={plate}><circle cx="160" cy="44" r="27" /></clipPath>
        <circle cx="164" cy="49" r="35" fill={INK} /><circle cx="160" cy="44" r="35" fill="#ffd52e" stroke={INK} strokeWidth="3" />
        <circle cx="160" cy="44" r="27" fill="#fff" /><image href={logo} x="133" y="17" width="54" height="54" clipPath={`url(#${plate})`} preserveAspectRatio="xMidYMid meet" />
      </>)}
      <g transform={`translate(0 ${lift})`}>
      <path d={rays} opacity=".12" />
      <path id={arc} d={`M18 ${y}Q160 ${y - 48} 302 ${y}`} fill="none" />
      <g className="big" textAnchor="middle" strokeLinejoin="round">
        <g fontSize={s1}>
          <text fill={INK} stroke={INK} strokeWidth="7" transform="translate(4 5)"><textPath href={`#${arc}`} startOffset="50%">{top}</textPath></text>
          <text fill="#ffd52e" stroke="#fff" strokeWidth="5" paintOrder="stroke"><textPath href={`#${arc}`} startOffset="50%">{top}</textPath></text>
        </g>
        {bottom && (
          <g fontSize={s2}>
            <text x="164" y="137" fill={INK} stroke={INK} strokeWidth="7">{bottom}</text>
            <text x="160" y="132" fill="#fff" stroke={INK} strokeWidth="3" paintOrder="stroke">{bottom}</text>
          </g>
        )}
      </g>
      <Star x={24} y={24} /><Star x={296} y={24} /><Star x={160} y={170} s={0.8} />
      <Curl x={100} y={174} f={-1} /><Curl x={220} y={174} f={1} />
      </g>
    </svg>
  );
}

/** Hand-drawn emblems on a 60 x 66 board. Light comes from the left; the shadow falls down and right. */
const art: Record<Emblem, { shape: string; body: React.ReactNode }> = {
  cup: {
    shape: "M13 22h34l-5 38H18zM10 15h40l2 8H8z",
    body: (<>
      <path d="M13 22h34l-5 38H18z" fill="#fff" /><path d="M37 22h10l-5 38h-9z" fill="#cfdcec" />
      <path d="M15 34h30l-2 15H17z" fill="#d3202b" /><path d="M36 34h9l-2 15h-8z" fill="#9f121d" />
      <path d="M10 15h40l2 8H8z" fill="#ffd52e" /><path d="M10 15h40l.6 3H9.400z" fill="#fff3b0" />
      <path d="M23 10q-5-5 0-9M33 10q-5-5 0-9" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
    </>),
  },
  tea: {
    shape: "M14 20h32l-4 41H18zM11 14h38v7H11z",
    body: (<>
      <path d="M33 0h5l-3 16h-5z" fill="#d3202b" /><path d="M14 20h32l-4 41H18z" fill="#e9b27a" /><path d="M38 20h8l-4 41h-7z" fill="#c98a4e" />
      <path d="M14 20h32l-1 9H15z" fill="#fff3dc" /><path d="M11 14h38v7H11z" fill="#ffd52e" /><path d="M11 14h38v3H11z" fill="#fff3b0" />
      {[[22, 55], [29, 56], [36, 55], [25, 49], [33, 49]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="3" fill="#3b1c12" />)}
    </>),
  },
  washer: {
    shape: "M10 8h40v52H10z",
    body: (<>
      <path d="M10 8h40v52H10z" fill="#fff" /><path d="M43 8h7v52h-7z" fill="#cfdcec" /><path d="M10 8h40v11H10z" fill="#d3202b" />
      <circle cx="17" cy="13.500" r="2.500" fill="#ffd52e" /><path d="M25 11h16v5H25z" fill="#fff" />
      <circle cx="29" cy="39" r="15" fill={INK} /><circle cx="29" cy="39" r="11" fill="#58bdf0" /><path d="M18 40q6-5 11 0t11 0a11 11 0 0 1-22 0" fill="#2a86c4" /><circle cx="25" cy="34" r="2.500" fill="#fff" />
    </>),
  },
  scissors: {
    shape: "M18 62a10 10 0 1 1 8-16l4-7 4 7a10 10 0 1 1 8 16 10 10 0 0 1-9-6l-3-7-3 7a10 10 0 0 1-9 6zM16 4l14 27L44 4l3 9-13 27h-8L13 13z",
    body: (<>
      <path d="M44 4 24 45l5 3 18-35z" fill="#cfdcec" /><path d="M16 4l20 41-5 3-18-35z" fill="#fff" />
      <g fill="none" strokeWidth="6"><circle cx="19" cy="53" r="7" stroke="#ffd52e" /><circle cx="41" cy="53" r="7" stroke="#d3202b" /></g><circle cx="30" cy="34" r="2.500" fill={INK} />
    </>),
  },
  car: {
    shape: "M5 34l8-3 6-13h22l8 13 6 4v17H5z",
    body: (<>
      <path d="M5 34l8-3 6-13h22l8 13 6 4v17H5z" fill="#d3202b" /><path d="M5 43h50v9H5z" fill="#9f121d" />
      <path d="M22 22h8v9H18zM33 22h6l5 9H33z" fill="#fff" /><path d="M6 36h7v4H6zM48 37h7v4h-7z" fill="#ffd52e" />
      <circle cx="17" cy="52" r="7" fill={INK} /><circle cx="44" cy="52" r="7" fill={INK} /><circle cx="17" cy="52" r="3" fill="#fff" /><circle cx="44" cy="52" r="3" fill="#fff" />
      <path d="M13 12q4-6 0-10M30 11q4-6 0-10M46 12q4-6 0-10" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
    </>),
  },
  bag: {
    shape: "M10 20h40l4 41H6z",
    body: (<>
      <path d="M20 24V14a10 10 0 0 1 20 0v10" fill="none" stroke="#fff" strokeWidth="4" /><path d="M10 20h40l4 41H6z" fill="#ffd52e" /><path d="M42 20h8l4 41h-9z" fill="#d9a800" />
      <path d="M30 29l3.500 7 8 1-6 5.500 1.500 8-7-4-7 4 1.500-8-6-5.500 8-1z" fill="#d3202b" />
    </>),
  },
};

export function Mark({ emblem, n, earned, last, painting }: { emblem: Emblem; n: number; earned: boolean; last: boolean; painting: boolean }) {
  const a = art[emblem];
  return (
    <svg viewBox="5 -3 53 70" className={painting ? "paint" : undefined} role="img" aria-label={`Stamp ${n}${earned ? ", earned" : ""}`}>
      {earned ? (<><path d={a.shape} fill={INK} transform="translate(3 3)" />{a.body}</>) : (<>
        <path d={a.shape} fill={last ? "#ffd52e" : "#8fd4f7"} stroke={INK} strokeWidth="2.500" strokeLinejoin="round" />
        <text className="big" x="30" y={last ? 44 : 48} textAnchor="middle" fontSize={last ? 8 : 18} fill={INK}>{last ? "LIBRE" : n}</text>
      </>)}
    </svg>
  );
}
export const BigEmblem = ({ emblem }: { emblem: Emblem }) => (
  <svg viewBox="4 -3 56 70" className="hero" aria-hidden="true"><path d={art[emblem].shape} fill={INK} transform="translate(3 3)" />{art[emblem].body}</svg>
);
