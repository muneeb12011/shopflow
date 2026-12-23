import * as THREE from "three";
import { loft } from "@/fitting/figure";
import { box, bump, clamp, Crowd, draw, during, glass, group, label, lerp, metal, paint, pop, put, ramp, rod, seed, Specks, turned, type Act } from "./kit";

/** The lipstick twists up, paints a stroke in the air and puts itself away; the gloss wand comes out dripping. */
export function lipDuo(): Act {
  const root = new THREE.Group();
  const red = "#d3062b";
  const shell = paint(red, { roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 });
  const steel = metal("#c9ccd2", 0.16);
  const grey = metal("#6b7077", 0.34);

  const stick = group(root, [0.24, 0, 0.1]);
  put(stick, box(0.27, 0.56, 0.27, 0.025), shell, [0, 0.28, 0]);
  const sleeve = group(stick, [0, 0.56, 0]);
  put(sleeve, box(0.245, 0.05, 0.245, 0.015), grey, [0, 0.02, 0]);
  put(sleeve, rod(0.105, 0.2), steel, [0, 0.13, 0]);
  const shape = new THREE.CylinderGeometry(0.082, 0.082, 0.34, 48, 24);
  const at = shape.getAttribute("position");
  for (let i = 0; i < at.count; i++) {
    const top = clamp((at.getY(i) - 0.02) / 0.15, 0, 1);
    const x = at.getX(i) * (1 - 0.32 * top ** 3);
    const z = at.getZ(i) * (1 - 0.32 * top ** 3);
    at.setXYZ(i, x, at.getY(i) + top * (x * 0.95 - (z * z) * 4), z);
  }
  shape.computeVertexNormals();
  const bullet = put(sleeve, shape, paint(red, { roughness: 0.32, sheen: 0.4, clearcoat: 0.35 }));
  const cap = put(root, box(0.272, 0.52, 0.272, 0.025), shell);

  const gloss = group(root, [-0.42, 0, 0]);
  put(gloss, box(0.24, 0.66, 0.24, 0.03), glass("#fff2f4", { thickness: 0.04 }), [0, 0.33, 0]);
  put(gloss, box(0.18, 0.55, 0.18, 0.03), paint("#ec1648", { roughness: 0.12, clearcoat: 1 }), [0, 0.315, 0]);
  const wand = group(gloss);
  put(wand, box(0.235, 0.46, 0.235, 0.02), grey, [0, 0.9, 0]);
  put(wand, rod(0.05, 0.04), steel, [0, 0.66, 0]);
  put(wand, rod(0.012, 0.4), paint("#f4c9d2"), [0, 0.46, 0]);
  put(wand, turned([[0, -0.08], [0.024, -0.05], [0.03, 0.02], [0.016, 0.07], [0, 0.08]], 20), paint("#ec1648", { roughness: 0.15, clearcoat: 1 }), [0, 0.24, 0]);
  const drip = put(gloss, new THREE.SphereGeometry(0.026, 20, 16), paint("#ec1648", { roughness: 0.1, clearcoat: 1 }));

  // The stroke, drawn a little at a time.
  const steps = 120;
  const line = (s: number) => new THREE.Vector3(lerp(-0.46, 0.84, s), 1.42 + Math.sin(s * Math.PI * 3.1 + 0.4) * 0.13, -0.42);
  const stroke = new THREE.BufferGeometry();
  const spots: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const p = line(s);
    const wide = 0.085 * Math.min(1, s * 18, (1 - s) * 9) ** 0.5 * (0.88 + 0.12 * Math.sin(s * 40));
    for (let k = 0; k <= 6; k++) {
      const x = k / 3 - 1;
      spots.push(p.x + x * 0.012, p.y + x * wide, p.z + (1 - x * x) * 0.018 + Math.sin(k * 2.3) * 0.004);
      if (i < steps && k < 6) index.push(i * 7 + k, i * 7 + k + 7, i * 7 + k + 1, i * 7 + k + 1, i * 7 + k + 7, i * 7 + k + 8);
    }
  }
  stroke.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  stroke.setIndex(index);
  stroke.computeVertexNormals();
  put(root, stroke, paint(red, { roughness: 0.3, clearcoat: 0.6, side: THREE.DoubleSide }));

  return {
    root, length: 9.5, rest: 5.4, view: { y: 0.82, r: 1.08, yaw: -0.12, pitch: 0.1 },
    play(t) {
      const off = ramp(t, 0.3, 1.2) * (1 - ramp(t, 8.3, 9.2));
      const over = Math.min(1, off * 1.6);
      cap.position.set(0.24 + ramp(off, 0.35, 1) * 0.42, 0.84 + Math.sin(over * Math.PI * 0.5) * 0.5 - ramp(off, 0.5, 1) * 1.08, 0.1 + ramp(off, 0.35, 1) * 0.12);
      cap.rotation.y = off * 0.5;
      const up = ramp(t, 1.2, 2.2) * (1 - ramp(t, 7.4, 8.2));
      bullet.position.y = 0.05 + up * 0.26;
      sleeve.rotation.y = up * Math.PI * 2;
      const draws = ramp(t, 3, 5.1);
      const away = ramp(t, 2.3, 3) * (1 - ramp(t, 5.1, 5.9));
      const lean = away * 0.85;
      const tip = line(draws);
      stick.rotation.set(-lean, 0, -away * 0.25);
      const reach = 1.03;
      const goal = new THREE.Vector3(0, reach, 0).applyEuler(stick.rotation);
      stick.position.set(lerp(0.24, tip.x - goal.x, away), Math.max(0, lerp(0, tip.y - goal.y, away)), lerp(0.1, tip.z - goal.z + 0.03, away));
      const from = Math.floor(ramp(t, 7.4, 8.6) * steps);
      const to = Math.floor(draws * steps);
      stroke.setDrawRange(from * 36, Math.max(0, to - from) * 36);
      const lift = ramp(t, 5.5, 6.2) * (1 - ramp(t, 7.1, 7.9));
      wand.position.y = lift * 0.62;
      wand.rotation.z = lift * 0.1 * Math.sin(t * 3);
      const age = clamp((t - 6.35) / 0.45, 0, 1);
      drip.visible = t > 6 && age < 1;
      drip.position.set(0, 0.78 - age * age * 0.2, 0);
      drip.scale.set(1, 1 + age, 1).multiplyScalar(ramp(t, 6, 6.35));
    },
  };
}

/** Lifts off, squeezes a swirl of cream on to the counter and stands back beside it. */
export function lotion(): Act {
  const root = new THREE.Group();
  const white = paint("#f6f3ee", { roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4 });
  const tube = group(root);
  const body = put(tube, loft([[0.2, 0.19, 0.19], [0.24, 0.2, 0.198], [0.5, 0.222, 0.165], [0.85, 0.25, 0.09], [1.12, 0.268, 0.022], [1.24, 0.27, 0.014], [1.25, 0.268, 0.004]], 64, 2), white);
  put(tube, turned([[0, 0], [0.16, 0], [0.172, 0.012], [0.176, 0.19], [0.165, 0.2], [0, 0.2]]), paint("#efeae3", { roughness: 0.35, clearcoat: 0.4 }));
  const mark = label(0.27, 0.42, "#f6f3ee", "#4a4642", [["shopflow", 0.1, 0.2], ["body lotion", 0.075, 0.34], ["fragrance free", 0.075, 0.44], ["200 ml", 0.06, 0.86]]);
  mark.position.set(0, 0.66, 0.158);
  mark.rotation.x = -0.215;
  tube.add(mark);
  const cream = paint("#fffaf2", { roughness: 0.34, clearcoat: 0.55, clearcoatRoughness: 0.3, sheen: 0.3 });
  const steps = 260;
  const helix = (s: number) => {
    const a = s * Math.PI * 2 * 3.4;
    const r = 0.3 * (1 - s) ** 0.8;
    return new THREE.Vector3(Math.cos(a) * r, 0.065 + s ** 1.15 * 0.36, Math.sin(a) * r);
  };
  class Swirl extends THREE.Curve<THREE.Vector3> {
    constructor() { super(); }
    getPoint(s: number) { return helix(s); }
  }
  const swirl = new THREE.TubeGeometry(new Swirl(), steps, 0.085, 18);
  const at = swirl.getAttribute("position");
  for (let i = 0; i <= steps; i++) {
    const c = helix(i / steps);
    const thin = Math.min(1, (i / steps) * 25 + 0.15) * (1 - 0.9 * ramp(i / steps, 0.72, 1));
    for (let k = 0; k <= 18; k++) {
      const n = i * 19 + k;
      at.setXYZ(n, c.x + (at.getX(n) - c.x) * thin, Math.max(0.004, c.y + (at.getY(n) - c.y) * thin), c.z + (at.getZ(n) - c.z) * thin);
    }
  }
  swirl.computeVertexNormals();
  const dollop = put(root, swirl, cream);
  const stream = put(root, rod(0.045, 1, 0.055, 20), cream);
  return {
    root, length: 8.5, rest: 6.2, view: { y: 0.92, r: 1.14, pitch: 0.16 },
    play(t) {
      const s = ramp(t, 1.3, 4.3);
      const lift = ramp(t, 0.3, 1.1) * (1 - ramp(t, 4.6, 5.7));
      const aside = ramp(t, 4.5, 5.6) * (1 - ramp(t, 7.4, 8.3));
      const p = helix(s);
      const squeezing = during(t, 1.2, 4.4, 0.35);
      tube.position.set(p.x * lift * 0.7 + aside * 0.52, lift * (0.42 + s * 0.24), p.z * lift * 0.7 - aside * 0.12);
      tube.rotation.set(0, aside * -0.35, -lift * p.x * 0.45);
      body.scale.set(1 + squeezing * 0.05, 1, 1 - squeezing * (0.22 + 0.06 * Math.sin(t * 9)));
      mark.position.z = 0.158 * body.scale.z + 0.004;
      swirl.setDrawRange(0, Math.floor(s * steps) * 18 * 6);
      dollop.scale.setScalar(1 - ramp(t, 7.5, 8.2));
      const gap = tube.position.y - p.y;
      stream.visible = squeezing > 0.1 && s > 0 && s < 1;
      stream.position.set((tube.position.x + p.x) / 2, p.y + gap / 2, (tube.position.z + p.z) / 2);
      stream.scale.set(squeezing, gap, squeezing);
    },
  };
}

/** Two squeezes, and foam piles up while bubbles float off. */
export function shampoo(): Act {
  const root = new THREE.Group();
  const bottle = group(root);
  const green = paint("#2f7a3b", { roughness: 0.18, clearcoat: 0.8, clearcoatRoughness: 0.1 });
  const body = put(bottle, loft([[0, 0.25, 0.14], [0.015, 0.275, 0.16], [0.06, 0.285, 0.168], [0.72, 0.285, 0.168], [0.86, 0.262, 0.155], [0.94, 0.19, 0.125], [0.98, 0.115, 0.1], [1.03, 0.1, 0.1]], 72, 3), green);
  const front = label(0.43, 0.6, "#f3dfd9", "#3b2320", [["shopflow", 0.13, 0.2], ["BAMBOO FIBRE", 0.075, 0.38], ["shampoo", 0.1, 0.52], ["for weak, brittle hair", 0.055, 0.66], ["385 ml", 0.05, 0.9]]);
  front.position.set(0, 0.42, 0.1715);
  bottle.add(front);
  const gold = metal("#d2a24c", 0.28);
  put(bottle, new THREE.CylinderGeometry(0.125, 0.125, 0.12, 48), gold, [0, 1.09, 0]);
  const lid = group(bottle, [0, 1.15, 0]);
  put(lid, turned([[0, 0.05], [0.115, 0.05], [0.126, 0.035], [0.126, 0], [0, 0]]), gold);
  const film = paint("#ffffff", { roughness: 0, transparent: true, iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [120, 520], envMapIntensity: 3, depthWrite: false });
  // Clear in the middle, bright round the rim.
  film.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", "diffuseColor.a = mix(0.06, 0.95, pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.2)) + min(.5, dot(totalSpecular, vec3(.25)));\n#include <opaque_fragment>");
  };
  const bubbles = new Crowd(root, new THREE.SphereGeometry(1, 28, 20), film, 34);
  const foam = new Crowd(root, new THREE.SphereGeometry(1, 20, 14), paint("#ffffff", { roughness: 0.4, sheen: 0.5, clearcoat: 0.3 }), 60);
  return {
    root, length: 9, rest: 5.2, view: { y: 0.82, r: 1.08, yaw: -0.2, pitch: 0.12 },
    play(t) {
      const squeeze = bump(t, 0.9, 1.9) + bump(t, 2.1, 3.1);
      body.scale.set(1 + squeeze * 0.035, 1 - squeeze * 0.012, 1 - squeeze * 0.2);
      front.position.z = 0.1715 * body.scale.z + 0.002;
      const open = ramp(t, 0.3, 0.7) * (1 - ramp(t, 3.4, 3.8));
      lid.rotation.x = -open * 0.5;
      lid.position.y = 1.15 + open * 0.03;
      bottle.rotation.z = Math.sin(t * 5) * 0.03 * during(t, 0.7, 3.3);
      bottle.position.y = squeeze * 0.015;
      for (let i = 0; i < 34; i++) {
        const born = 1.1 + (i / 34) * 2.8;
        const age = t - born;
        const life = 3.4 + seed(i) * 1.4;
        const size = (0.035 + seed(i + 40) ** 2 * 0.1) * pop(t, born, 0.7);
        const gone = age > life ? 0 : 1;
        const a = seed(i + 80) * Math.PI * 2;
        const out = (0.1 + age * 0.17) * (0.4 + seed(i + 7));
        bubbles.set(i, [Math.cos(a) * out + Math.sin(t * 1.3 + i) * 0.05, 1.24 + age * (0.1 + seed(i + 3) * 0.16) + Math.sin(t * 1.7 + i * 2) * 0.03, Math.sin(a) * out * 0.8], age > 0 ? size * gone : 0);
      }
      bubbles.done();
      for (let i = 0; i < 60; i++) {
        const a = i * 2.4;
        const ring = Math.sqrt(i / 60);
        const x = Math.cos(a) * (0.24 + ring * 0.3);
        const z = Math.sin(a) * (0.16 + ring * 0.24) + 0.03;
        const size = (0.05 + seed(i) * 0.065) * (1.25 - ring * 0.6) * pop(t, 1.5 + (i / 60) * 2, 0.8) * (1 - ramp(t, 7.4 + seed(i + 5) * 0.6, 8.6));
        foam.set(i, [x, size * 0.55, z], size);
      }
      foam.done();
    },
  };
}

/** The stopper comes off, the nozzle is pressed twice, the scent hangs in the air and rose petals fall. */
export function perfume(): Act {
  const root = new THREE.Group();
  const bottle = group(root);
  put(bottle, box(0.86, 0.96, 0.4, 0.07, 6), glass("#fffaf5", { thickness: 0.18 }), [0, 0.48, 0]);
  const juice = box(0.7, 0.66, 0.24, 0.04, 6);
  const still = (juice.getAttribute("position") as THREE.BufferAttribute).clone();
  put(bottle, juice, paint("#f6a877", { roughness: 0.25, emissive: "#f08a55", emissiveIntensity: 0.35 }), [0, 0.43, 0]);
  put(bottle, rod(0.008, 0.62, 0.008, 10), paint("#fff4ea"), [0, 0.5, 0.125]);
  const plate = label(0.4, 0.4, "#fbf5ec", "#26201c", [["shopflow", 0.15, 0.36], ["ROSE", 0.13, 0.58], ["eau de parfum", 0.08, 0.76]], true);
  plate.position.set(0, 0.45, 0.203);
  bottle.add(plate);
  const gold = metal("#d8b06a", 0.18);
  put(bottle, turned([[0, 0], [0.15, 0], [0.16, 0.012], [0.15, 0.03], [0.125, 0.04], [0.125, 0.09], [0, 0.09]]), gold, [0, 0.96, 0]);
  const button = group(bottle, [0, 1.05, 0]);
  put(button, rod(0.075, 0.13), gold, [0, 0.065, 0]);
  put(button, rod(0.014, 0.02, 0.014, 14), paint("#4a3a22"), [-0.075, 0.085, 0], [0, 0, Math.PI / 2]);
  const stopper = group(root);
  put(stopper, box(0.44, 0.25, 0.3, 0.07, 3), glass("#ffffff", { thickness: 0.2, flatShading: true }), [0, 0.15, 0]);
  put(stopper, rod(0.085, 0.09), glass("#ffffff"), [0, 0, 0]);
  const mist = new Specks(240, "#fff7f0");
  root.add(mist.points);
  const petal = new THREE.CircleGeometry(0.1, 28);
  const leaf = petal.getAttribute("position");
  for (let i = 0; i < leaf.count; i++) {
    const [x, y] = [leaf.getX(i), leaf.getY(i)];
    leaf.setXYZ(i, x * (0.75 + y * 2.4), y, (x * x + y * y * 0.6) * 4.5);
  }
  petal.computeVertexNormals();
  const petals = new Crowd(root, petal, paint("#ffffff", { roughness: 0.6, sheen: 1, side: THREE.DoubleSide }), 26, (i) => ["#f7b4bd", "#ffd5d3", "#ee8b9b", "#fbe3dc"][i % 4]);
  const presses = [1.9, 2.9];
  return {
    root, length: 9, rest: 3.35, view: { y: 0.78, r: 1.06, yaw: 0.22, pitch: 0.1 },
    play(t) {
      const off = ramp(t, 0.3, 1.5) * (1 - ramp(t, 7.2, 8.4));
      stopper.position.set(ramp(off, 0.3, 1) * 0.74, 1.06 + Math.sin(Math.min(1, off * 1.5) * Math.PI * 0.5) * 0.36 - ramp(off, 0.45, 1) * 1.38, ramp(off, 0.3, 1) * 0.14);
      stopper.rotation.set(0, off * 0.7, -Math.sin(off * Math.PI) * 0.4);
      const push = presses.reduce((v, p) => v + bump(t, p - 0.18, p + 0.42), 0);
      button.position.y = 1.05 - push * 0.045;
      bottle.rotation.z = -push * 0.035;
      const slosh = presses.reduce((v, p) => (t > p ? v + Math.exp(-(t - p) * 1.4) * Math.sin((t - p) * 11) : v), 0) * 0.09;
      const at = juice.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < at.count; i++) if (still.getY(i) > 0.2) at.setY(i, still.getY(i) + still.getX(i) * slosh + Math.sin(still.getX(i) * 14 + t * 8) * Math.abs(slosh) * 0.05);
      at.needsUpdate = true;
      for (let i = 0; i < 240; i++) {
        const born = presses[i % 2] + seed(i) * 0.3;
        const age = t - born;
        const far = 1 - Math.exp(-age * (2 + seed(i + 5)));
        const spread = 0.34 * far;
        const a = seed(i + 9) * Math.PI * 2;
        const r = Math.sqrt(seed(i + 13)) * spread;
        mist.set(i, -0.09 - far * (0.35 + seed(i + 2) * 0.6), 1.13 + Math.sin(a) * r + far * 0.08 - age * 0.03, Math.cos(a) * r, 0.02 + far * 0.2, age > 0 ? 0.42 * (1 - ramp(age, 0.5, 3)) : 0);
      }
      mist.done();
      for (let i = 0; i < 26; i++) {
        const born = 2.2 + seed(i) * 3.2;
        const age = Math.max(0, t - born);
        const x = (seed(i + 20) - 0.5) * 2;
        const z = (seed(i + 40) - 0.5) * 1.1 + (Math.abs(x) < 0.6 ? 0.42 : 0);
        const y = Math.max(0.025, 2.1 - age * (0.55 + seed(i + 60) * 0.25));
        const air = y > 0.03 ? 1 : 0;
        petals.set(i, [x + Math.sin(age * 2 + i) * 0.12, y, z], t > born ? 1 - ramp(t, 8, 8.8) : 0, [Math.sin(age * 2.4 + i) * air * 1.2 + (1 - air) * (Math.PI / 2 + 0.2), i, air * Math.cos(age * 1.7 + i)]);
      }
      petals.done();
    },
  };
}

/** Rolls the big stone over a silk pillow, turns round and uses the little one, then the gua sha glides past. */
export function roller(): Act {
  const root = new THREE.Group();
  const silk = put(root, new THREE.SphereGeometry(1, 72, 40, 0, Math.PI * 2, 0, Math.PI / 2), paint("#f6d3d0", { roughness: 0.45, sheen: 1, sheenRoughness: 0.25, sheenColor: "#ffffff" }));
  silk.scale.set(0.98, 0.36, 0.56);
  const stone = () => paint("#ffffff", {
    roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.06, sheen: 0.3,
    map: draw(256, 128, (ctx) => {
      ctx.fillStyle = "#f3c4c0";
      ctx.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 46; i++) {
        ctx.globalAlpha = 0.1 + seed(i) * 0.16;
        ctx.fillStyle = i % 3 ? "#fff1ee" : "#e39a99";
        ctx.beginPath();
        ctx.ellipse(seed(i + 9) * 256, seed(i + 19) * 128, 8 + seed(i + 3) * 46, 2 + seed(i + 5) * 10, seed(i) * 3, 0, 7);
        ctx.fill();
      }
    }),
  });
  const gold = metal("#e0a58c", 0.16);
  const tool = group(root);
  put(tool, turned([[0, -0.36], [0.022, -0.35], [0.026, -0.3], [0.038, -0.1], [0.044, 0], [0.038, 0.1], [0.026, 0.3], [0.022, 0.35], [0, 0.36]], 32), stone());
  const wheels: { spin: THREE.Group; r: number }[] = [];
  for (const [end, r, wide] of [[-1, 0.14, 0.26], [1, 0.085, 0.15]] as const) {
    const fork = group(tool, [0, end * 0.36, 0]);
    put(fork, new THREE.TorusGeometry(wide * 0.62, 0.011, 12, 32, Math.PI), gold, [0, end * (r + 0.02), 0], [end > 0 ? Math.PI : 0, Math.PI / 2, 0]);
    put(fork, rod(0.026, 0.06), gold);
    const spin = group(fork, [0, end * (r + 0.02), 0]);
    const wheel = turned(Array.from({ length: 17 }, (_, i) => {
      const a = (i / 16) * Math.PI;
      return [Math.sin(a) ** 0.75 * r, -Math.cos(a) * wide * 0.56] as [number, number];
    }), 40);
    put(spin, wheel, stone(), [0, 0, 0], [Math.PI / 2, 0, 0]);
    wheels.push({ spin, r });
  }
  const wing = new THREE.Shape();
  wing.moveTo(-0.24, 0.02);
  wing.bezierCurveTo(-0.2, 0.2, 0.1, 0.24, 0.28, 0.16);
  wing.bezierCurveTo(0.34, 0.12, 0.3, 0.04, 0.24, 0.02);
  wing.bezierCurveTo(0.2, -0.02, 0.24, -0.08, 0.18, -0.1);
  wing.bezierCurveTo(0.02, -0.06, -0.12, -0.08, -0.24, 0.02);
  const sha = put(root, new THREE.ExtrudeGeometry(wing, { depth: 0.02, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.018, bevelSegments: 6, curveSegments: 24 }), stone());
  const height = (x: number, z = 0) => 0.36 * Math.sqrt(Math.max(0, 1 - (x / 0.98) ** 2 - (z / 0.56) ** 2));
  return {
    root, length: 9, rest: 1.6, view: { y: 0.46, r: 1, yaw: 0.12, pitch: 0.24 },
    play(t) {
      const small = ramp(t, 3.6, 4.4) * (1 - ramp(t, 8.1, 8.9));
      const use = small > 0.5 ? 1 : 0;
      const roll = Math.sin(clamp(t - 0.4, 0, 3.2) * 1.963) * 0.4 - 0.26 + Math.sin(clamp(t - 4.5, 0, 3.2) * 1.963) * 0.34;
      const flip = Math.sin(small * Math.PI);
      const { r } = wheels[use];
      const lean = -0.95;
      const angle = lean + small * Math.PI;
      const end = use ? 0.36 + r + 0.02 : -(0.36 + r + 0.02);
      const slope = Math.atan2(height(roll + 0.01) - height(roll - 0.01), 0.02);
      tool.rotation.z = angle;
      const wx = roll - Math.sin(slope) * r;
      const wy = height(roll) + Math.cos(slope) * r - 0.008;
      // The hand keeps the middle still while it turns the tool round.
      const straight: [number, number] = [wx + Math.sin(angle) * end, wy - Math.cos(angle) * end];
      const mid: [number, number] = [0.1, 0.72 + flip * 0.2];
      tool.position.set(lerp(straight[0], mid[0], flip), lerp(straight[1], mid[1], flip), 0.02);
      for (const wheel of wheels) wheel.spin.rotation.z = -roll / wheel.r - angle;
      const glide = ramp(t, 1, 3.3) * (1 - ramp(t, 5.2, 7.6));
      const x = lerp(-0.62, 0.35, glide);
      sha.position.set(x, height(x, 0.36) + 0.1, 0.37);
      sha.rotation.set(-0.35, 0, Math.sin(glide * Math.PI) * 0.12 - x * 0.35);
      silk.scale.y = 0.36 - Math.abs(Math.sin(roll * 4)) * 0.004;
    },
  };
}

/** The dropper unscrews, a drop swells and falls, and rings spread where it lands. */
export function oil(): Act {
  const root = new THREE.Group();
  const plinth = paint("#e3c3a4", { roughness: 0.6 });
  put(root, turned([[0, 0], [0.34, 0], [0.34, 0.05], [0.2, 0.09], [0.16, 0.16], [0.2, 0.22], [0.36, 0.26], [0.36, 0.32], [0, 0.32]]), plinth, [0.16, 0, -0.1]);
  const amber = glass("#c9731d", { thickness: 0.3, attenuationColor: new THREE.Color("#8a3c06"), attenuationDistance: 0.35 });
  const bottle = group(root, [0.16, 0.32, -0.1]);
  put(bottle, turned([[0, 0], [0.17, 0], [0.195, 0.02], [0.2, 0.05], [0.2, 0.54], [0.18, 0.62], [0.1, 0.67], [0.085, 0.7], [0.085, 0.78]]), amber);
  put(bottle, turned([[0, 0.03], [0.17, 0.03], [0.175, 0.06], [0.175, 0.42], [0, 0.42]]), paint("#8a3d08", { roughness: 0.2, emissive: "#a04a08", emissiveIntensity: 0.4 }));
  const wrap = new THREE.CylinderGeometry(0.203, 0.203, 0.3, 48, 1, true, -0.95, 1.9);
  const print = label(0.39, 0.3, "#f7efe2", "#3a2413", [["shopflow", 0.17, 0.34], ["AMBER OIL", 0.12, 0.56], ["30 ml", 0.09, 0.78]]);
  put(bottle, wrap, print.material, [0, 0.27, 0]);
  print.geometry.dispose();
  const black = paint("#1c1a19", { roughness: 0.5 });
  const dropper = group(root);
  put(dropper, new THREE.CylinderGeometry(0.105, 0.105, 0.15, 40), black, [0, 0.075, 0]);
  const bulb = put(dropper, turned([[0.07, 0.15], [0.075, 0.2], [0.075, 0.32], [0.06, 0.39], [0.025, 0.42], [0, 0.42]]), paint("#2a2726", { roughness: 0.75 }));
  put(dropper, turned([[0.03, 0], [0.03, -0.42], [0.012, -0.52], [0.012, -0.56]], 24), glass("#ffffff", { thickness: 0.02 }));
  const inside = put(dropper, rod(0.02, 0.36, 0.02, 16), paint("#c86f1a", { roughness: 0.2, emissive: "#a04a08", emissiveIntensity: 0.4 }), [0, -0.24, 0]);
  const gold = paint("#d07a1f", { roughness: 0.05, clearcoat: 1 });
  const drop = put(root, turned([[0, -0.034], [0.022, -0.027], [0.034, -0.006], [0.028, 0.018], [0.01, 0.046], [0, 0.06]], 24), gold);
  const pool = put(root, turned([[0.24, 0], [0.225, 0.014], [0.16, 0.024], [0, 0.027]], 48), gold, [-0.42, 0.001, 0.2]);
  const rings = [0, 1, 2].map(() => put(root, new THREE.TorusGeometry(1, 0.03, 8, 64), paint("#ffd9a3", { transparent: true, opacity: 0.5, roughness: 0.1 }), [-0.42, 0.02, 0.2], [Math.PI / 2, 0, 0]));
  const falls = [3.1, 4.1, 5.1];
  return {
    root, length: 8.6, rest: 3.0, view: { y: 0.82, r: 1.06, yaw: -0.15, pitch: 0.16 },
    play(t) {
      const out = ramp(t, 0.9, 1.7) * (1 - ramp(t, 6.8, 7.6));
      const over = ramp(t, 1.5, 2.5) * (1 - ramp(t, 5.9, 7));
      const twist = ramp(t, 0.2, 1) - ramp(t, 7.5, 8.3);
      dropper.position.set(lerp(0.16, -0.42, over), 1.04 + out * 0.66 - over * 0.36, lerp(-0.1, 0.2, over));
      dropper.rotation.y = -twist * Math.PI * 2;
      const pinch = falls.reduce((v, f) => v + bump(t, f - 0.55, f + 0.15), 0);
      bulb.scale.set(1 - pinch * 0.28, 1, 1 + pinch * 0.12);
      inside.scale.y = 1 - ramp(t, 2.6, 5.2) * 0.45 * (1 - ramp(t, 7, 7.6));
      const tip = dropper.position.y - 0.56;
      const f = falls.find((v) => t < v + 0.36);
      drop.visible = false;
      if (f !== undefined && t > f - 0.6) {
        const age = Math.max(0, t - f);
        drop.visible = true;
        drop.position.set(-0.42, Math.max(0.02, tip - 0.05 - age * age * 5), 0.2);
        drop.scale.setScalar(ramp(t, f - 0.6, f) * 1.5);
        if (tip - 0.05 - age * age * 5 < 0.02) drop.visible = false;
      }
      const size = falls.reduce((v, x) => v + pop(t, x + 0.32, 0.6) / 3, 0) * (1 - ramp(t, 7.6, 8.4));
      pool.scale.set(Math.max(1e-4, Math.sqrt(size)), 1, Math.max(1e-4, Math.sqrt(size)));
      rings.forEach((ring, i) => {
        const age = clamp((t - falls[i] - 0.32) / 0.9, 0, 1);
        ring.visible = age > 0 && age < 1;
        ring.scale.set(0.03 + age * 0.3, 0.03 + age * 0.3, 0.12);
        (ring.material as THREE.MeshPhysicalMaterial).opacity = 0.6 * (1 - age);
      });
    },
  };
}
