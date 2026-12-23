import * as THREE from "three";
import type { Cloth } from "./wardrobe";

const SIZE = 256;

function paint(draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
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
  canvas: { roughness: 0.86, sheen: 0.08 },
};

const drawn = new Map<Cloth, { map: THREE.CanvasTexture; bump: THREE.CanvasTexture }>();

/** Drawing a weave is slow, so each is drawn once in pale grey and tinted for every colour. */
function weaveOf(cloth: Cloth) {
  const ready = drawn.get(cloth);
  if (ready) return ready;
  const weave = weaves[cloth];
  const map = paint((ctx) => {
    ctx.fillStyle = cloth === "windowpane" ? "#a8a8a8" : "#eeeeee";
    ctx.fillRect(0, 0, SIZE, SIZE);
    if (cloth === "windowpane") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 125, SIZE, 3.5);
      ctx.fillRect(125, 0, 3.5, SIZE);
    }
    grain(ctx, weave.amount * 1.5, weave.at);
  });
  map.colorSpace = THREE.SRGBColorSpace;
  const bump = paint((ctx) => {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, SIZE, SIZE);
    grain(ctx, 70, weave.at);
  });
  const made = { map, bump };
  drawn.set(cloth, made);
  return made;
}

/** A cloth material: any fabric in any colour. The textures are shared, so only the material is disposed. */
export function makeFabric(cloth: Cloth, color: string, repeat: [number, number] = [2, 2]) {
  const { map, bump } = weaveOf(cloth);
  const share = (texture: THREE.Texture) => {
    const own = texture.clone();
    own.repeat.set(...repeat);
    return own;
  };
  const tint = new THREE.Color(color);
  if (cloth === "windowpane") tint.multiplyScalar(2.3);
  return new THREE.MeshPhysicalMaterial({
    map: share(map),
    bumpMap: share(bump),
    color: tint,
    bumpScale: weaves[cloth].bump,
    side: THREE.DoubleSide,
    vertexColors: true,
    sheenColor: new THREE.Color(color).lerp(new THREE.Color("#ffffff"), 0.35),
    ...finish[cloth],
  });
}

/** Tie silk, woven with a stripe or a small dot. */
export function makeSilk(color: string, pattern: "stripe" | "dot") {
  const texture = paint((ctx) => {
    ctx.fillStyle = "#c9c9c9";
    ctx.fillRect(0, 0, SIZE, SIZE);
    if (pattern === "stripe") {
      ctx.lineWidth = 16;
      for (const [style, shift] of [["#ffffff", 0], ["#6f6f6f", 26]] as const) {
        ctx.strokeStyle = style;
        ctx.beginPath();
        for (let x = -SIZE; x <= SIZE * 2; x += SIZE / 2) {
          ctx.moveTo(x + shift, -10);
          ctx.lineTo(x + shift + SIZE + 20, SIZE + 10);
        }
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = "#ffffff";
      for (const [x, y] of [[32, 32], [96, 96], [160, 32], [224, 96], [32, 160], [96, 224], [160, 160], [224, 224]]) {
        ctx.beginPath();
        ctx.arc(x, y, 13, 0, 7);
        ctx.fill();
      }
    }
    grain(ctx, 9, (x, y) => ((x + y) % 5 < 2 ? 1 : -1));
  });
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshPhysicalMaterial({ map: texture, color: new THREE.Color(color).multiplyScalar(1.5), roughness: 0.36, sheen: 0.7, sheenRoughness: 0.3, sheenColor: new THREE.Color(color).lerp(new THREE.Color("#ffffff"), 0.5), vertexColors: true, side: THREE.DoubleSide });
}

export function disposeFabric(material: THREE.Material) {
  const m = material as THREE.MeshPhysicalMaterial;
  m.map?.dispose();
  m.bumpMap?.dispose();
  m.dispose();
}
