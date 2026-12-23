import * as THREE from "three";
import type { Cloth } from "./wardrobe";

const SIZE = 512;

function paint(draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** Fine grain drawn straight into the pixels. `weave` returns -1 to 1 for each point. */
function grain(ctx: CanvasRenderingContext2D, amount: number, weave: (x: number, y: number) => number) {
  const image = ctx.getImageData(0, 0, SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4;
      const v = weave(x, y) * amount;
      image.data[i] += v;
      image.data[i + 1] += v;
      image.data[i + 2] += v;
    }
  }
  ctx.putImageData(image, 0, 0);
}

const noise = () => Math.random() * 2 - 1;
const weaves: Record<Cloth, { amount: number; bump: number; at: (x: number, y: number) => number }> = {
  jersey: { amount: 9, bump: 0.5, at: (x, y) => Math.sin(x * 0.79) * Math.sin(y * 0.4 + (x % 8 < 4 ? 0 : 1.6)) * 0.7 + noise() * 0.5 },
  wool: { amount: 15, bump: 0.9, at: () => noise() * noise() * 2 },
  herringbone: { amount: 78, bump: 1, at: (x, y) => ((y + (x % 64 < 32 ? x : -x) + 512) % 16 < 8 ? 1 : -1) * 0.8 + noise() * 0.3 },
  windowpane: { amount: 10, bump: 0.4, at: (x, y) => ((x + y) % 4 < 2 ? 0.6 : -0.6) + noise() * 0.4 },
  suiting: { amount: 9, bump: 0.4, at: (x, y) => ((x + y) % 4 < 2 ? 0.6 : -0.6) + noise() * 0.4 },
  satin: { amount: 4, bump: 0.15, at: (x) => (x % 3 ? 0.3 : -0.5) },
  leather: { amount: 7, bump: 1.1, at: (x, y) => Math.sin(x * 0.31 + Math.sin(y * 0.21) * 2) * Math.sin(y * 0.29 + Math.sin(x * 0.17) * 2) + noise() * 0.3 },
  nylon: { amount: 5, bump: 0.25, at: (x, y) => (x % 4 < 2 === y % 4 < 2 ? 0.5 : -0.5) },
  denim: { amount: 22, bump: 0.8, at: (x, y) => ((x + y * 2) % 6 < 3 ? 0.7 : -0.7) + noise() * 0.6 },
  canvas: { amount: 9, bump: 0.6, at: (x, y) => (x % 6 < 3 === y % 6 < 3 ? 0.6 : -0.6) + noise() * 0.3 },
};

const finish: Record<Cloth, Partial<THREE.MeshPhysicalMaterialParameters>> = {
  jersey: { roughness: 0.95, sheen: 0.6, sheenRoughness: 0.6 },
  wool: { roughness: 1, sheen: 1, sheenRoughness: 0.45 },
  herringbone: { roughness: 1, sheen: 0.7, sheenRoughness: 0.5 },
  windowpane: { roughness: 0.85, sheen: 0.5, sheenRoughness: 0.5 },
  suiting: { roughness: 0.78, sheen: 0.5, sheenRoughness: 0.4 },
  satin: { roughness: 0.36, sheen: 0.3, sheenRoughness: 0.3 },
  leather: { roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.28 },
  nylon: { roughness: 0.44, clearcoat: 0.12, clearcoatRoughness: 0.5 },
  denim: { roughness: 0.92 },
  canvas: { roughness: 0.82, sheen: 0.2 },
};

/** A cloth material with its weave drawn in code, so any product colour can have any fabric. */
export function makeFabric(cloth: Cloth, color: string, repeat: [number, number] = [2, 2]) {
  const weave = weaves[cloth];
  const map = paint((ctx) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, SIZE, SIZE);
    if (cloth === "windowpane") {
      ctx.fillStyle = "rgba(190,208,240,.55)";
      ctx.fillRect(0, 250, SIZE, 7);
      ctx.fillRect(250, 0, 7, SIZE);
    }
    grain(ctx, weave.amount, weave.at);
  });
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = paint((ctx) => {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, SIZE, SIZE);
    grain(ctx, 70, weave.at);
  });
  map.repeat.set(...repeat);
  bumpMap.repeat.set(...repeat);
  return new THREE.MeshPhysicalMaterial({
    map,
    bumpMap,
    bumpScale: weave.bump,
    side: THREE.DoubleSide,
    vertexColors: true,
    sheenColor: new THREE.Color(color).lerp(new THREE.Color("#ffffff"), 0.35),
    ...finish[cloth],
  });
}

export function disposeFabric(material: THREE.Material) {
  const m = material as THREE.MeshPhysicalMaterial;
  m.map?.dispose();
  m.bumpMap?.dispose();
  m.dispose();
}
