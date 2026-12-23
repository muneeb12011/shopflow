import type { Category, Product } from "@shopflow/api-client";
import * as THREE from "three";

const TURNS = 2; // coils per category
const PITCH = 3.7; // how far one coil carries you
const RADIUS = 3.1;
const WIDTH = 2.5;
const PER_TURN = 7;
const SEG = 14;

/** Depth of one category, and where the first one begins behind the hero loop. */
export const WORLD_DEPTH = TURNS * PITCH;
export const TUNNEL_START = -4;

/** The coil wanders a little, so you never see straight to the end. */
export function axis(z: number, out: { x: number; y: number }) {
  const d = Math.max(0, TUNNEL_START - z);
  const ease = Math.min(1, d / 8);
  out.x = Math.sin(d * 0.17) * 1.5 * ease;
  out.y = Math.sin(d * 0.23 + 1) * 0.9 * ease;
  return out;
}

export interface TunnelPhoto {
  product: Product;
  geometry: THREE.BufferGeometry;
  z: number;
}

/** The ribbon wound into a coil with the photos on the inside, one category after another. */
export function windTunnel(categories: Category[], products: Product[], squeeze: number): TunnelPhoto[] {
  const photos: TunnelPhoto[] = [];
  const centre = { x: 0, y: 0 };
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= SEG; i++) {
    uv.push(i / SEG, 0, i / SEG, 1);
    if (i < SEG) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }

  categories.forEach((category, world) => {
    const own = products.filter((p) => p.categoryId === category.id);
    const total = Math.round(TURNS * PER_TURN);
    for (let n = 0; n < total && own.length > 0; n++) {
      const position: number[] = [];
      const normal: number[] = [];
      for (let i = 0; i <= SEG; i++) {
        const turn = (world * total + n + i / SEG) / PER_TURN;
        const angle = turn * Math.PI * 2;
        const z = TUNNEL_START - turn * PITCH;
        axis(z, centre);
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        // The far edge leans inwards, so every photo tips towards whoever is flying past.
        for (const [edge, r] of [[0.5, RADIUS + 0.55], [-0.5, RADIUS - 0.55]] as const) {
          position.push(centre.x + sin * r * squeeze, centre.y - cos * r, z + edge * WIDTH * 0.9);
          normal.push(-sin * 0.9, cos * 0.9, 0.44);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
      geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      geometry.setIndex(index);
      photos.push({
        product: own[n % own.length],
        geometry,
        z: TUNNEL_START - ((world * total + n + 0.5) / PER_TURN) * PITCH,
      });
    }
  });
  return photos;
}
