import type { Product } from "@shopflow/api-client";

export type Cut = "base" | "shirt" | "tee" | "hoodie" | "bomber" | "biker" | "puffer" | "parka" | "blazer" | "coat" | "wrap" | "trucker";
export type Cloth = "jersey" | "wool" | "herringbone" | "windowpane" | "suiting" | "satin" | "leather" | "nylon" | "denim" | "canvas";

export interface Wearable {
  cut: Cut;
  cloth: Cloth;
  color: string;
  /** Collars, cords, buttons and stitching. */
  trim: string;
  /** Trousers that complete the look. */
  legs: string;
  /** What shows at the neck of an open front. */
  under?: string;
  tie?: string;
  /** The inside of a jacket or coat. */
  lining?: string;
  /** The room changes colour with the clothes. */
  room: string;
  ink: string;
  line: string;
}

const blue = { room: "#1f45d8", ink: "#f1f4ff" };
const sky = { room: "#d5dff2", ink: "#3a0518" };
const red = { room: "#ff4314", ink: "#3a0518" };
const green = { room: "#0b6b4a", ink: "#e2f7d2" };
const sun = { room: "#f6b71c", ink: "#3a0518" };
const pink = { room: "#f9a6c3", ink: "#3a0518" };
const wine = { room: "#8a1540", ink: "#ffe3ea" };

/** Clothes the figure can put on, by product name. The colours are taken from each photo. */
const wardrobe: Record<string, Wearable> = {
  "White Pullover Hoodie": { cut: "hoodie", cloth: "jersey", color: "#f0eeea", trim: "#ffffff", legs: "#7f9bb8", ...red, line: "Goes over your head" },
  "Terracotta Hoodie": { cut: "hoodie", cloth: "jersey", color: "#b5623f", trim: "#1c1413", legs: "#1b191c", ...sky, line: "Hands in the pocket" },
  "Grey Marl Hoodie": { cut: "hoodie", cloth: "jersey", color: "#9aa3a8", trim: "#e6e8ea", legs: "#2a3140", ...sun, line: "Sunday, all week" },
  "Windowpane Three-Piece Suit": { cut: "blazer", cloth: "windowpane", color: "#34507f", trim: "#1d2c4a", legs: "#34507f", under: "#f5f6fa", tie: "#5a1f3d", lining: "#c98a3a", ...sun, line: "Say yes to the wedding" },
  "Midnight Navy Suit": { cut: "blazer", cloth: "suiting", color: "#161b30", trim: "#0c0f1c", legs: "#161b30", under: "#fbfbfd", tie: "#2c4fa3", lining: "#7d1f3d", ...pink, line: "Walks in first" },
  "Royal Blue Suit Jacket": { cut: "blazer", cloth: "suiting", color: "#2b4390", trim: "#c9a24b", legs: "#20222c", under: "#ffffff", lining: "#d9c9a8", ...sky, line: "Louder than a tie" },
  "Camel Wrap Coat": { cut: "wrap", cloth: "wool", color: "#b58c62", trim: "#a87d52", legs: "#191719", under: "#191719", lining: "#5a2a22", ...wine, line: "Tie it and leave" },
  "Cream Wool Overcoat": { cut: "coat", cloth: "wool", color: "#e4d8c2", trim: "#3b342c", legs: "#191719", under: "#8d8682", lining: "#8a5a34", ...blue, line: "Main character weather" },
  "Herringbone Wool Coat": { cut: "coat", cloth: "herringbone", color: "#c4c2be", trim: "#1f1f20", legs: "#232326", under: "#141416", lining: "#8f1d2a", ...red, line: "Borrowed from grandpa" },
  "Cloud Puffer Jacket": { cut: "puffer", cloth: "nylon", color: "#ddd8cd", trim: "#c9c3b6", legs: "#33476b", ...green, line: "Wear the duvet" },
  "Black Quilted Jacket": { cut: "puffer", cloth: "nylon", color: "#1e2023", trim: "#3a3d42", legs: "#8c98a5", ...pink, line: "Light as nothing" },
  "Olive Hooded Parka": { cut: "parka", cloth: "canvas", color: "#4c4a2f", trim: "#2f2e1d", legs: "#25262a", under: "#dcd8cc", ...sun, line: "Let it rain" },
  "Copper Bomber Jacket": { cut: "bomber", cloth: "satin", color: "#b0593b", trim: "#8f452c", legs: "#22252f", under: "#f2efe9", ...blue, line: "Catch the light" },
  "Leather Jacket": { cut: "biker", cloth: "leather", color: "#17171a", trim: "#c8ccd2", legs: "#262a36", under: "#f2efe9", ...red, line: "Better every year" },
  "Denim Jacket": { cut: "trucker", cloth: "denim", color: "#22304c", trim: "#a3703a", legs: "#d8cfbf", under: "#f2efe9", ...sun, line: "Raw, then yours" },
  "White Cotton T-Shirt": { cut: "tee", cloth: "jersey", color: "#f7f7f5", trim: "#e6e6e2", legs: "#20222a", ...wine, line: "Start here" },
};

export const wearableOf = (product: Pick<Product, "name">): Wearable | undefined => wardrobe[product.name];
