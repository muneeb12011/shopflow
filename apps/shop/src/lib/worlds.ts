export interface World {
  bg: string;
  fg: string;
  line: string;
}

/** Each category owns one saturated colour, used on its band, its ribbon back and its product pages. */
const worlds: Record<string, World> = {
  electronics: { bg: "#1f45d8", fg: "#f1f4ff", line: "Things with a pulse" },
  fashion: { bg: "#ff4314", fg: "#3a0518", line: "Worn, not stored" },
  sports: { bg: "#0b6b4a", fg: "#e2f7d2", line: "Made to get dirty" },
  "home-living": { bg: "#f6b71c", fg: "#3a0518", line: "For the long evenings" },
  beauty: { bg: "#f9a6c3", fg: "#3a0518", line: "Five minutes for you" },
  furniture: { bg: "#8a1540", fg: "#ffe3ea", line: "Sit down, stay a while" },
};
const fallback: World = { bg: "#3a0518", fg: "#d5dff2", line: "Something else entirely" };

export const slugify = (name: string) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const worldOf = (category: string): World => worlds[slugify(category)] ?? fallback;
