const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminance = (hex: string) => {
  const [r, g, b] = channels(hex).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrastWithWhite = (hex: string) => 1.05 / (luminance(hex) + 0.05);

/** Darkens an owner's accent colour until white text on it is easy to read (WCAG AA). */
export function readableAccent(input: string | undefined, fallback: string): string {
  let hex = input && /^#[0-9a-f]{6}$/i.test(input) ? input.toLowerCase() : fallback;
  while (contrastWithWhite(hex) < 4.5) hex = "#" + channels(hex).map((v) => Math.floor(v * 0.93).toString(16).padStart(2, "0")).join("");
  return hex;
}
