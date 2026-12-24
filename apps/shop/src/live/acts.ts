import { lipDuo, lotion, oil, perfume, roller, shampoo } from "./beauty";
import type { LiveName } from "./catalogue";
import { chinos, dress, gown, sneakers } from "./clothes";
import { armchair, bookcase, dining, sofa, table } from "./furniture";
import { bed, candles, gallery, plant } from "./home";
import type { Act } from "./kit";
import { dumbbells, helmet, mat, slamBall, tent } from "./sports";
import { earbuds, headphones, keyboard, laptop, television, watch } from "./tech";

export const acts: Record<LiveName, () => Act> = {
  lipDuo, lotion, shampoo, perfume, roller, oil,
  headphones, earbuds, watch, keyboard, laptop, television,
  plant, candles, gallery, bed,
  dining, sofa, table, armchair, bookcase,
  slamBall, mat, dumbbells, helmet, tent,
  dress, gown, chinos, sneakers,
};
