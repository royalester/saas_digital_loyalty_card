/** Shared button and field looks. Every target is at least 48 px tall. */
const base = "inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 px-5 py-2.5 text-center font-bold disabled:cursor-not-allowed disabled:opacity-50 ";
export const solid = base + "border-2 border-[#15171c] bg-[#15171c] text-white hover:bg-[#33363f]";
export const outline = base + "border-2 border-[#15171c] bg-white hover:bg-[#f1f2f4]";
export const danger = base + "border-2 border-[#a30f1d] bg-[#a30f1d] text-white hover:bg-[#86101b]";
export const quiet = "inline-flex min-h-12 cursor-pointer items-center gap-1.5 px-2 font-bold underline underline-offset-4 disabled:opacity-50";
export const field = "mt-1 block min-h-12 w-full border-2 border-[#15171c] bg-white px-3 text-lg font-normal";
export const chip = (on: boolean) => `inline-flex min-h-12 items-center gap-2 border-2 border-[#15171c] px-4 font-bold ${on ? "bg-[#15171c] text-white" : "bg-white hover:bg-[#f1f2f4]"}`;
