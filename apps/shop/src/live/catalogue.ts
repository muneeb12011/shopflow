import type { Product } from "@shopflow/api-client";

export type LiveName =
  | "lipDuo" | "lotion" | "shampoo" | "perfume" | "roller" | "oil"
  | "headphones" | "earbuds" | "watch" | "keyboard" | "laptop" | "television"
  | "plant" | "candles" | "gallery" | "bed"
  | "dining" | "sofa" | "table" | "armchair" | "bookcase"
  | "slamBall" | "mat" | "dumbbells" | "helmet" | "tent"
  | "dress" | "gown" | "chinos" | "sneakers";

/** Products that come to life, what they do, and their own room where the category's colour would swallow them. */
const live: Record<string, [name: LiveName, does: string, room?: string, ink?: string]> = {
  "Red Lip Duo": ["lipDuo", "Twist up, paint a stroke"],
  "Floral Eau de Parfum": ["perfume", "Two sprays and a few petals"],
  "Rose Quartz Face Roller": ["roller", "Big stone, then the little one"],
  "Fragrance-Free Body Lotion": ["lotion", "One good squeeze"],
  "Bamboo Fibre Shampoo": ["shampoo", "Squeeze, foam, bubbles"],
  "Amber Essential Oil": ["oil", "Three drops is plenty"],
  "Sony WH-1000XM6": ["headphones", "Unfold and turn it up"],
  "AirPods Pro 3": ["earbuds", "Flip the lid, out they come"],
  "Smartwatch Pro": ["watch", "Strap on, wake up"],
  "Mechanical Keyboard": ["keyboard", "Every key goes down"],
  "MacBook Air M3": ["laptop", "Open it up"],
  'Samsung 4K Smart TV 55"': ["television", "Switch it on"],
  "Ceramic Plant Pot": ["plant", "Water it, watch it grow"],
  "Scented Candle Set": ["candles", "Light all three"],
  "Gallery Wall Print Set": ["gallery", "Hang them, then straighten them"],
  "Linen Bedding Set": ["bed", "Make the bed"],
  "Velvet Dining Set": ["dining", "Pull up a chair"],
  "Modern Sofa": ["sofa", "Drop the cushions, sit down"],
  "Hairpin Coffee Table": ["table", "Four legs, one top, one coffee"],
  "Velvet Armchair": ["armchair", "Legs on, seat down"],
  "Wall-to-Wall Bookcase": ["bookcase", "Fill every shelf"],
  "Slam Ball": ["slamBall", "Pick it up, slam it down"],
  "Yoga Mat Pro": ["mat", "Roll it out"],
  "Dumbbells Set 20kg": ["dumbbells", "Curl, curl, clank"],
  "Cycling Helmet": ["helmet", "Feel the air go through"],
  "Camping Tent 4-Person": ["tent", "Pitch it before dark"],
  "Floral Summer Dress": ["dress", "Belt on, then twirl", "#f6b71c", "#3a0518"],
  "Red Evening Gown": ["gown", "Rises, turns, takes the room", "#f9a6c3", "#3a0518"],
  "Slim Fit Chinos": ["chinos", "Off for a walk without you", "#1f45d8", "#ffffff"],
  "Retro Running Sneakers": ["sneakers", "Laces tied, off they go", "#0b6b4a", "#ffffff"],
};

export const liveOf = (product: Pick<Product, "name">) => {
  const found = live[product.name];
  return found && { name: found[0], does: found[1], room: found[2], ink: found[3] };
};
