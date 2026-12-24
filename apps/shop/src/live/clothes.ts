import * as THREE from "three";
import { box, bump, clamp, Crowd, draw, during, fabric, fall, group, lerp, metal, paint, pipe, pop, press, put, ramp, rod, seed, Specks, turned, wood, type Act, type V3 } from "./kit";

type Surface = (a: number, s: number, out: THREE.Vector3) => void;

/** Cloth that goes all the way round: `a` is the angle from the front, `s` runs from one edge to the other. */
class Loft {
  readonly mesh: THREE.Mesh;
  private at: THREE.BufferAttribute;
  constructor(parent: THREE.Object3D, material: THREE.Material, private rows: number, private around: number) {
    const geometry = new THREE.BufferGeometry();
    const uv: number[] = [];
    const index: number[] = [];
    const ring = around + 1;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= around; j++) {
      uv.push(j / around, 1 - i / rows);
      const c = i * ring + j;
      if (i < rows && j < around) index.push(c, c + ring, c + 1, c + 1, c + ring, c + ring + 1);
    }
    this.at = new THREE.BufferAttribute(new Float32Array(ring * (rows + 1) * 3), 3);
    geometry.setAttribute("position", this.at);
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    material.side = THREE.DoubleSide;
    this.mesh = put(parent, geometry, material);
    this.mesh.frustumCulled = false;
  }
  shape(surface: Surface) {
    const ring = this.around + 1;
    for (let i = 0; i <= this.rows; i++) for (let j = 0; j <= this.around; j++) {
      surface((j / this.around) * Math.PI * 2, i / this.rows, spot);
      this.at.setXYZ(i * ring + j, spot.x, spot.y, spot.z);
    }
    this.at.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
    // Close the seam, so light runs straight across it.
    const n = this.mesh.geometry.getAttribute("normal") as THREE.BufferAttribute;
    for (let i = 0; i <= this.rows; i++) {
      const [p, q] = [i * ring, i * ring + this.around];
      spot.set(n.getX(p) + n.getX(q), n.getY(p) + n.getY(q), n.getZ(p) + n.getZ(q)).normalize();
      n.setXYZ(p, spot.x, spot.y, spot.z);
      n.setXYZ(q, spot.x, spot.y, spot.z);
    }
    return this;
  }
}
const spot = new THREE.Vector3();

/** Half width and half depth of the dress form at a height above its waist. */
const FORM = [[-0.24, 0.185, 0.145], [-0.12, 0.17, 0.13], [0, 0.128, 0.1], [0.1, 0.145, 0.115], [0.2, 0.168, 0.142], [0.29, 0.172, 0.12], [0.36, 0.178, 0.092], [0.405, 0.135, 0.075], [0.44, 0.066, 0.062], [0.52, 0.054, 0.056]];
function form(y: number): [number, number] {
  let i = 0;
  while (i < FORM.length - 2 && FORM[i + 1][0] < y) i++;
  const [a, b] = [FORM[i], FORM[i + 1]];
  const u = THREE.MathUtils.smoothstep(y, a[0], b[0]) * 0.5 + clamp((y - a[0]) / (b[0] - a[0]), 0, 1) * 0.5;
  return [lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
}

/** How far round, how fast, and how the cloth swings on after stopping. */
function twirl(t: number, from: number, to: number, turns: number) {
  const angle = (u: number) => ramp(u, from, to) * turns * Math.PI * 2;
  const speed = (u: number) => (angle(u + 0.05) - angle(u - 0.05)) / 0.1;
  const after = Math.max(0, t - to + 0.5);
  const swing = after > 0 ? Math.exp(-after * 1.7) * Math.sin(after * 5.5) : 0;
  return { angle: angle(t), lift: Math.min(1, (speed(t - 0.18) / 9) ** 2), lag: speed(t - 0.08) * 0.05 - swing * 0.45 };
}

interface Cut {
  /** Height of the top edge above the waist, by angle. */
  top: (a: number) => number;
  length: number;
  rest: number;
  open: number;
  folds: number;
  deep: number;
}

/** A dress on a tailor's form. */
function gownOn(root: THREE.Object3D, cloth: THREE.Material, bodice: THREE.Material, cut: Cut) {
  const linen = fabric("#efe3cf");
  const oak = wood("#a9713d", "#5a3112");
  const base = group(root);
  put(base, turned([[0, 0], [0.2, 0], [0.205, 0.012], [0.19, 0.03], [0.05, 0.045], [0.022, 0.07], [0, 0.07]]), oak);
  const pole = put(base, rod(0.016, 1), metal("#d3a552", 0.25), [0, 0.5, 0]);
  const body = group(root);
  new Loft(body, linen, 34, 44).shape((a, s, out) => {
    const y = lerp(-0.24, 0.52, s);
    const [x, z] = form(y);
    out.set(Math.sin(a) * x, y, Math.cos(a) * z * (Math.cos(a) > 0 && y > 0.1 && y < 0.3 ? 1 + 0.06 * Math.sin(((y - 0.1) / 0.2) * Math.PI) : 1));
  });
  put(body, turned([[0, 0], [0.058, 0], [0.06, 0.012], [0.05, 0.022], [0.018, 0.03], [0.014, 0.05], [0.026, 0.066], [0.02, 0.085], [0, 0.09]], 36), oak, [0, 0.52, 0]);
  const top = new Loft(body, bodice, 26, 72);
  top.shape((a, s, out) => {
    const y = lerp(cut.top(a), -0.01, s);
    const [x, z] = form(y);
    const loose = 1.05 + 0.012 * Math.sin(a * 22) * s;
    const bust = Math.cos(a) > 0 && y > 0.1 && y < 0.3 ? 1 + 0.06 * Math.sin(((y - 0.1) / 0.2) * Math.PI) : 1;
    out.set(Math.sin(a) * x * loose, y, Math.cos(a) * z * loose * bust);
  });
  const skirt = new Loft(body, cloth, 34, 112);
  /** `waist` is the height off the floor. */
  const dress = (waist: number, lift: number, lag: number, t: number) => {
    body.position.y = waist;
    pole.scale.y = Math.max(0.05, waist);
    pole.position.y = waist / 2;
    const rows = 34;
    const step = cut.length / rows;
    // Work out how one line of the skirt hangs, at eight angles, then blend round.
    const lines: number[][] = [];
    const K = 24;
    for (let k = 0; k < K; k++) {
      const a = (k / K) * Math.PI * 2;
      let r = 0;
      let y = 0;
      const line = [0, 0];
      for (let i = 1; i <= rows; i++) {
        const s = i / rows;
        const wave = lift * 0.17 * Math.sin(a * 3 - t * 5 + s * 2) * s + 0.03 * Math.sin(a * 2 + t * 1.6) * s;
        const lean = lerp(cut.rest * (1.35 - 0.55 * s), cut.open * (0.75 + 0.35 * s), lift) + wave;
        r += Math.sin(lean) * step;
        y -= Math.cos(lean) * step;
        const floor = 0.012 - waist;
        if (y < floor) {
          // What cannot hang any lower lies on the floor and spreads.
          r += (floor - y) * 0.36;
          y = floor;
        }
        line.push(r, y);
      }
      lines.push(line);
    }
    let was = -1;
    let i = 0;
    skirt.shape((a, s, out) => {
      if (s !== was) i = Math.round((was = s) * rows);
      const f = (a / (Math.PI * 2)) * K;
      const k = Math.floor(f) % K;
      const u = f - Math.floor(f);
      const [p, q] = [lines[k], lines[(k + 1) % K]];
      const r = lerp(p[i * 2], q[i * 2], u);
      let y = lerp(p[i * 2 + 1], q[i * 2 + 1], u);
      const fold = Math.cos(a * cut.folds + Math.sin(a * 3) * 0.7);
      const deep = cut.deep * Math.min(1, s * 2.2) * (1 - lift * 0.55);
      const wide = r * (1 + fold * deep);
      if (y < 0.03 - waist) y += (1 + fold) * 0.018 * s + 0.012 * Math.sin(r * 34 + a * 5);
      else y += fold * deep * 0.06 * lift;
      const turn = a - lag * s * s;
      out.set(Math.sin(turn) * (0.1345 + wide), y, Math.cos(turn) * (0.105 + wide));
    });
  };
  return { body, dress };
}

const flowers = (across: number, down: number) => {
  const map = draw(1024, 1024, (ctx) => {
    ctx.fillStyle = "#d8131f";
    ctx.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 150; i++) {
      const [x, y, r] = [seed(i) * 1024, seed(i + 400) * 1024, 11 + seed(i + 800) * 9];
      ctx.strokeStyle = "#e8b06a";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 20 * (seed(i + 3) - 0.5), y + 26, x + 34 * (seed(i + 5) - 0.5), y + 50);
      ctx.stroke();
      ctx.fillStyle = ["#fbe3c0", "#3a0d2a", "#f4a261", "#fbe3c0"][i % 4];
      for (let k = 0; k < 5; k++) {
        ctx.beginPath();
        ctx.arc(x + Math.cos(k * 1.257 + i) * r * 0.75, y + Math.sin(k * 1.257 + i) * r * 0.75, r * 0.52, 0, 7);
        ctx.fill();
      }
      ctx.fillStyle = "#f6b71c";
      ctx.beginPath();
      ctx.arc(x, y, r * 0.35, 0, 7);
      ctx.fill();
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(across, down);
  return map;
};

/** The belt cinches, then it twirls until the skirt stands out. */
export function dress(): Act {
  const root = new THREE.Group();
  const spin = group(root);
  const cloth = paint("#ffffff", { map: flowers(3, 1), roughness: 0.8, sheen: 0.3 });
  const bodice = paint("#ffffff", { map: flowers(1.6, 0.7), roughness: 0.8, sheen: 0.3 });
  const { body, dress: hang } = gownOn(spin, cloth, bodice, {
    // A deep V in front, up over both shoulders, a gentle scoop behind.
    top: (a) => {
      const front = Math.max(0, Math.cos(a));
      return 0.425 - 0.2 * front ** 5 - 0.03 * Math.max(0, -Math.cos(a)) ** 2;
    },
    length: 0.7, rest: 0.42, open: 1.12, folds: 18, deep: 0.1,
  });
  for (const s of [1, -1]) {
    const cap = new Loft(body, bodice, 10, 40);
    cap.shape((a, u, out) => {
      const r = 0.06 + Math.sin(u * 1.9) * 0.026 + Math.sin(a * 9) * 0.006 * u;
      out.set(s * (0.142 + u * 0.075 - Math.cos(a) * 0.02), 0.345 + Math.cos(a) * r * 1.05 + 0.012 - u * 0.022, Math.sin(a) * r * 0.95);
    });
  }
  const belt = group(body, [0, 0.005, 0]);
  const straw = paint("#c08a55", { roughness: 0.8 });
  const band = put(belt, new THREE.CylinderGeometry(0.139, 0.139, 0.052, 64, 1, true), straw);
  straw.side = THREE.DoubleSide;
  band.scale.z = 0.8;
  const buckle = group(belt, [0, 0, 0.115]);
  for (const x of [-0.034, 0.034]) put(buckle, box(0.014, 0.076, 0.014, 0.005), wood("#d29b61", "#8a5a30"), [x, 0, 0]);
  for (const y of [-0.031, 0.031]) put(buckle, box(0.08, 0.014, 0.014, 0.005), wood("#d29b61", "#8a5a30"), [0, y, 0]);
  put(buckle, rod(0.004, 0.066), metal("#e3c07a"), [0, 0, 0.006], [0, 0, Math.PI / 2]);
  const petal = new THREE.CircleGeometry(0.02, 12);
  petal.scale(0.7, 1, 1);
  const petals = new Crowd(root, petal, paint("#ffffff", { side: THREE.DoubleSide, roughness: 0.7 }), 46, (i) => ["#fbe3c0", "#ff5a2a", "#d8131f", "#f9a6c3"][i % 4]);
  return {
    root, length: 9, rest: 3.4, view: { y: 0.82, r: 0.98, yaw: -0.15, pitch: 0.1 },
    play(t) {
      const a = twirl(t, 1.2, 5, 3);
      const b = twirl(t, 5.6, 7.9, -1);
      const lift = Math.max(a.lift, b.lift);
      spin.rotation.y = a.angle + b.angle;
      hang(1.0 + lift * 0.03, lift, a.lag + b.lag, t);
      const loose = 1 + (1 - pop(t, 0.3, 0.8)) * 0.35 + ramp(t, 8.4, 9) * 0.35;
      belt.scale.set(loose, 1, loose);
      for (let i = 0; i < 46; i++) {
        const age = t - 1.9 - seed(i) * 2;
        const far = 0.35 + (1 - Math.exp(-age * 1.1)) * (0.35 + seed(i + 7) * 0.4);
        const g = i * 2.4 + age * 1.5;
        const y = 0.45 + seed(i + 20) * 0.35 + age * 0.3 - age * age * 0.16;
        petals.set(i, [Math.sin(g) * far, Math.max(0.01, y), Math.cos(g) * far], age > 0 ? ramp(age, 0, 0.3) * (1 - ramp(age, 2.6, 3.3)) : 0, y > 0.01 ? [age * 4 + i, age * 3, i] : [-Math.PI / 2, 0, i]);
      }
      petals.done();
    },
  };
}

/** Rises out of a pool of satin, turns once slowly and once fast, and melts back down. */
export function gown(): Act {
  const root = new THREE.Group();
  const spin = group(root);
  const satin = paint("#d1061c", { roughness: 0.42, sheen: 1, sheenRoughness: 0.3, sheenColor: new THREE.Color("#ff7a80"), clearcoat: 0.12, clearcoatRoughness: 0.5 });
  const { dress: hang } = gownOn(spin, satin, satin, {
    // High at the throat, bare shoulders, low back.
    top: (a) => {
      const front = Math.max(0, Math.cos(a));
      return 0.235 + 0.185 * THREE.MathUtils.smoothstep(front, 0.3, 0.85) - 0.09 * Math.max(0, -Math.cos(a)) ** 2;
    },
    length: 1.12, rest: 0.4, open: 0.98, folds: 13, deep: 0.13,
  });
  return {
    root, length: 10, rest: 4.6, view: { y: 0.8, r: 1.08, yaw: 0.35, pitch: 0.12 },
    play(t) {
      const up = ramp(t, 0.2, 1.9) * (1 - ramp(t, 8.6, 9.9));
      const a = twirl(t, 2, 6.2, 2.5);
      const b = twirl(t, 6.6, 8.6, -0.5);
      const lift = Math.max(a.lift, b.lift) * 0.92;
      spin.rotation.y = a.angle + b.angle;
      hang(lerp(0.26, 1.05, up), lift, a.lag + b.lag, t);
    },
  };
}

interface Shades { upper: string; guard: string; stripe: string; sole: string; grip: string; lace: string }

/** Outline of the foot at the sole, by angle from the toe. */
const outline = (a: number, out: THREE.Vector3) => {
  const z = Math.cos(a);
  const x = Math.sin(a);
  // Widest behind the toes, narrow at the arch.
  const wide = 0.039 + 0.006 * Math.cos((z - 0.45) * 2.6) - 0.004 * Math.exp(-(((z + 0.15) / 0.3) ** 2));
  return out.set(Math.sign(x) * Math.abs(x) ** 0.72 * wide, 0, Math.sign(z) * Math.abs(z) ** 0.86 * 0.15);
};
const upper: Surface = (a, s, out) => {
  outline(a, out);
  const front = (1 + Math.cos(a)) / 2;
  const [cx, cz] = [Math.sin(a) * 0.033, -0.082 + Math.cos(a) * 0.05];
  const high = 0.108 + 0.028 * front ** 2 + 0.016 * (1 - front) ** 3;
  const k = s ** 1.15;
  const toe = lerp(0.036, 0.05, front) * Math.sin(Math.min(1, s / 0.3) * Math.PI * 0.5);
  const belly = Math.sin(s * Math.PI) * 0.004;
  out.set(lerp(out.x, cx, k) + Math.sin(a) * belly, 0.027 + toe + (high - lerp(0.036, 0.05, front)) * s ** lerp(1.25, 2.1, front), lerp(out.z, cz, k));
};

/** One shoe, about 30 cm long, toe towards +z. Returns the bow so it can be tied. */
function shoe(parent: THREE.Object3D, c: Shades) {
  const it = group(parent);
  const skin = draw(1024, 512, (ctx) => {
    ctx.fillStyle = c.upper;
    ctx.fillRect(0, 0, 1024, 512);
    // Mesh over the toes.
    ctx.fillStyle = "rgba(0,0,0,.09)";
    for (let y = 0; y < 512; y += 9) for (let x = (y / 9) % 2 ? 5 : 0; x < 1024; x += 10) if (x < 190 || x > 834) ctx.fillRect(x, y, 4, 4);
    // The guard round the bottom, higher at toe and heel. The canvas bottom is the sole.
    ctx.fillStyle = c.guard;
    ctx.beginPath();
    ctx.moveTo(0, 512);
    for (let x = 0; x <= 1024; x += 8) {
      const a = (x / 1024) * Math.PI * 2;
      ctx.lineTo(x, 512 - (62 + 45 * Math.max(0, Math.cos(a)) ** 3 + 95 * Math.max(0, -Math.cos(a)) ** 6));
    }
    ctx.lineTo(1024, 512);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,.18)";
    ctx.lineWidth = 3;
    ctx.stroke();
    // A ribbon with a notched end on each side.
    for (const m of [1, -1]) {
      ctx.save();
      ctx.translate(512, 0);
      ctx.scale(m, 1);
      ctx.fillStyle = c.stripe;
      ctx.beginPath();
      ctx.moveTo(-300, 400);
      ctx.lineTo(-120, 175);
      ctx.lineTo(-88, 215);
      ctx.lineTo(-45, 205);
      ctx.lineTo(-215, 415);
      ctx.fill();
      ctx.restore();
    }
  });
  new Loft(it, paint("#ffffff", { map: skin, roughness: 0.75 }), 26, 80).shape((a, s, out) => upper(a, 1 - s, out));
  const base = (scale: number) => {
    const shape = new THREE.Shape();
    for (let i = 0; i <= 70; i++) {
      outline((i / 70) * Math.PI * 2, spot);
      shape[i ? "lineTo" : "moveTo"](spot.x * scale, -spot.z * (1 + (scale - 1) * 0.35));
    }
    return shape;
  };
  const slab = (scale: number, high: number) => new THREE.ExtrudeGeometry(base(scale), { depth: high, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2, steps: 1 }).rotateX(-Math.PI / 2);
  put(it, slab(1.09, 0.018), paint(c.sole, { roughness: 0.6 }), [0, 0.01, 0]);
  put(it, slab(1.08, 0.005), paint(c.grip, { roughness: 0.7 }), [0, 0.002, 0]);
  for (const s of [1, -1]) put(it, box(0.004, 0.009, 0.05, 0.002), paint("#2b2b2f", { roughness: 0.2, clearcoat: 1 }), [s * 0.0432, 0.02, -0.088]);
  // Padding round the ankle, and the dark inside.
  const rim: V3[] = [];
  for (let i = 0; i < 28; i++) {
    upper((i / 28) * Math.PI * 2, 1, spot);
    rim.push([spot.x, spot.y, spot.z]);
  }
  put(it, pipe(rim, 0.0055, 80, true), paint(c.upper, { roughness: 0.9 }));
  put(it, new THREE.CircleGeometry(1, 32), paint("#6b625c", { roughness: 1 }), [0, 0.115, -0.082], [-Math.PI / 2 - 0.1, 0, 0]).scale.set(0.032, 0.05, 1);
  put(it, box(0.042, 0.062, 0.01, 0.005), paint(c.upper, { roughness: 0.85 }), [0, 0.158, -0.034], [-0.42, 0, 0]);
  // Laces go over the top of the foot, rung by rung.
  const lace = paint(c.lace, { roughness: 0.9 });
  const onFoot = (x: number, s: number): V3 => {
    let a = 0.02;
    for (; a < 1.4; a += 0.02) {
      upper(a, s, spot);
      if (spot.x >= Math.abs(x)) break;
    }
    return [Math.sign(x) * spot.x, spot.y + 0.003, spot.z];
  };
  for (let i = 0; i < 5; i++) {
    const [s, n] = [0.52 + i * 0.09, 0.52 + Math.min(4.6, i + 0.8) * 0.09];
    const mid = onFoot(0.0001, (s + n) / 2);
    for (const m of [1, -1]) put(it, pipe([onFoot(m * 0.023, s), [0, mid[1] + 0.003, mid[2]], onFoot(-m * 0.023, n)], 0.0026, 14), lace);
  }
  const knot = onFoot(0.0001, 0.93);
  const bow = group(it, [0, knot[1] + 0.005, knot[2]]);
  put(bow, new THREE.SphereGeometry(0.006, 14, 10), lace);
  for (const m of [1, -1]) {
    put(bow, pipe([[0, 0, 0], [m * 0.022, 0.016, 0.004], [m * 0.046, 0.008, 0.014], [m * 0.03, -0.004, 0.014], [0, 0, 0]], 0.0026, 30), lace);
    put(bow, pipe([[0, 0, 0], [m * 0.014, -0.001, 0.016], [m * 0.024, -0.016, 0.036]], 0.0026, 16), lace);
  }
  return { it, bow };
}

/** They land, tie their own laces and go for a run. */
export function sneakers(): Act {
  const root = new THREE.Group();
  const shades: Shades = { upper: "#f5f1ea", guard: "#ff6a1f", stripe: "#ff4a1c", sole: "#fbf8f2", grip: "#e8431a", lace: "#ffffff" };
  const pair = [-1, 1].map((side) => {
    const foot = group(root, [side * 0.21, 0, 0]);
    foot.scale.setScalar(3.8);
    // Turns about the ball of the foot when pushing off.
    const roll = group(foot, [0, 0, 0.07]);
    const made = shoe(roll, shades);
    made.it.position.z = -0.07;
    return { foot, roll, bow: made.bow, side };
  });
  const dust = new Specks(40, "#ffffff");
  root.add(dust.points);
  return {
    root, length: 9, rest: 3.4, view: { y: 0.42, r: 0.92, yaw: 0.95, pitch: 0.2 },
    play(t) {
      const run = during(t, 2.7, 6.6, 0.7);
      const jump = bump(t, 6.9, 7.7);
      const out = ramp(t, 8.3, 8.9);
      pair.forEach(({ foot, roll, bow, side }, i) => {
        const start = 0.1 + i * 0.22;
        const drop = fall(t, start, 0.8, 1.2);
        const phase = (t - 2.7) * 9.5 + (i ? Math.PI : 0);
        const high = Math.max(0, Math.sin(phase)) * run;
        foot.position.set(side * 0.21, drop + high * 0.3 + jump * 0.42 + out * 1.4, Math.cos(phase) * -0.3 * run);
        // Heel up on the way back, toe up on the way forward.
        const tilt = (Math.sin(phase) * 0.35 - Math.cos(phase) * 0.42) * run;
        roll.rotation.x = Math.max(-0.35, tilt) + drop * 0.5 - jump * 0.35 + press(t, 7.7, 0.4) * 0.05;
        roll.rotation.z = side * jump * -0.25;
        foot.rotation.y = side * 0.1 * (1 - run) + drop * side;
        foot.visible = t > start && out < 1;
        const tied = pop(t, 1.35 + i * 0.35, 0.7);
        bow.scale.set(Math.max(0.05, tied), Math.max(0.2, tied) * (1 + Math.abs(Math.sin(phase)) * 0.35 * run), Math.max(0.2, tied));
      });
      for (let i = 0; i < 40; i++) {
        const landed = i < 20 ? 0.58 + (i % 2) * 0.22 : 7.68;
        const age = t - landed;
        const a = seed(i) * Math.PI * 2;
        const far = 0.2 + (1 - Math.exp(-age * 4)) * (0.3 + seed(i + 3) * 0.3);
        dust.set(i, Math.cos(a) * far, 0.04 + age * 0.08, Math.sin(a) * far * 1.3, 0.1 + age * 0.15, age > 0 ? 0.35 * (1 - ramp(age, 0.1, 0.9)) : 0);
      }
      dust.done();
    },
  };
}

/** Nobody in them, and off they go. */
export function chinos(): Act {
  const root = new THREE.Group();
  const it = group(root);
  const twill = draw(256, 256, (ctx) => {
    ctx.fillStyle = "#a18a62";
    ctx.fillRect(0, 0, 256, 256);
    ctx.lineWidth = 1.2;
    for (let i = -256; i < 256; i += 4) {
      ctx.strokeStyle = i % 8 ? "rgba(255,240,210,.13)" : "rgba(40,25,5,.13)";
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.stroke();
    }
  });
  twill.wrapS = twill.wrapT = THREE.RepeatWrapping;
  twill.repeat.set(4, 9);
  const cloth = paint("#ffffff", { map: twill, roughness: 0.9, sheen: 0.2 });
  const seam = paint("#8a7450", { roughness: 0.9 });
  const [RISE, THIGH, SHIN] = [0.24, 0.36, 0.4];
  const total = RISE + THIGH + SHIN;
  const white: Shades = { upper: "#fbfbf8", guard: "#f1f0ea", stripe: "#2f8f5b", sole: "#ffffff", grip: "#e8e6dd", lace: "#ffffff" };
  const legs = [1, -1].map((side) => {
    const loft = new Loft(it, cloth, 48, 32);
    const cuff = new Loft(it, seam, 5, 32);
    const foot = shoe(it, white);
    foot.it.scale.setScalar(0.98);
    foot.bow.visible = false;
    return { side, loft, cuff, foot: foot.it, line: [] as number[] };
  });
  // The waistband, its lining, loops and one button.
  const waist = group(it);
  const ring = (grow: number, high: number, material: THREE.Material, y: number) => {
    material.side = THREE.DoubleSide;
    put(waist, new THREE.CylinderGeometry(0.178 * grow, 0.182 * grow, high, 64, 1, true), material, [0, y, 0]).scale.z = 0.68;
  };
  ring(1.02, 0.042, seam, 0.004);
  ring(0.985, 0.07, paint("#fdfaf0", { roughness: 1 }), -0.01);
  for (const a of [0.55, 1.5, 2.5, 3.8, 4.8, 5.75]) put(waist, box(0.012, 0.056, 0.007, 0.003), cloth, [Math.sin(a) * 0.187, 0.004, Math.cos(a) * 0.128], [0, a, 0]);
  put(waist, rod(0.009, 0.006), paint("#4a3a22", { roughness: 0.3 }), [0, 0.004, 0.129], [Math.PI / 2, 0, 0]);
  put(it, pipe([[0, -0.02, 0.1275], [0.014, -0.09, 0.131], [0.012, -0.13, 0.128], [0, -0.15, 0.12]], 0.0016, 24), seam);
  for (const s of [1, -1]) put(it, pipe([[s * 0.1, -0.022, 0.108], [s * 0.145, -0.075, 0.087], [s * 0.18, -0.13, 0.05]], 0.0022, 20), seam);

  const pose = (leg: (typeof legs)[number], swing: number, bend: number) => {
    const rows = 64;
    let [y, z] = [0, 0];
    const line = [0, 0, 0];
    const step = total / rows;
    for (let i = 1; i <= rows; i++) {
      const d = i * step;
      const angle = swing * ramp(d, RISE * 0.3, RISE * 1.25) - bend * ramp(d, RISE + THIGH - 0.075, RISE + THIGH + 0.075);
      y -= Math.cos(angle) * step;
      z += Math.sin(angle) * step;
      line.push(y, z, angle);
    }
    leg.line = line;
    return { y, z, angle: swing - bend };
  };
  // Everything that is the same all the way round one row is worked out once.
  const row = { d: -1, y: 0, z: 0, sin: 0, cos: 1, split: 0, round: 0, hx: 0, hz: 0, fold: 0, centre: 0 };
  const measure = (leg: (typeof legs)[number], d: number) => {
    const f = clamp(d / total, 0, 1) * 64;
    const i = Math.min(63, Math.floor(f));
    const read = (k: number) => lerp(leg.line[i * 3 + k], leg.line[i * 3 + 3 + k], f - i);
    const angle = read(2);
    row.d = d;
    row.y = read(0);
    row.z = read(1);
    row.sin = Math.sin(angle);
    row.cos = Math.cos(angle);
    row.split = ramp(d, RISE * 0.55, RISE * 1.12);
    row.round = lerp(0.104, 0.056, THREE.MathUtils.smoothstep(d, RISE * 0.8, total * 0.93));
    row.hx = lerp(0.18, 0.2, ramp(d, 0, RISE));
    row.hz = lerp(0.123, 0.128, ramp(d, 0, RISE * 0.8));
    row.fold = 0.0036 * (Math.exp(-(((d - RISE - THIGH) / 0.08) ** 2)) + 1.4 * ramp(d, total - 0.2, total) + 0.6 * bump(d, RISE * 0.7, RISE * 1.7));
    row.centre = lerp(0.1, 0.088, d / total);
  };
  const place = (leg: (typeof legs)[number], d: number, a: number, grow: number, out: THREE.Vector3) => {
    if (d !== row.d) measure(leg, d);
    const crease = row.fold * Math.sin(d * 105 + a * 2 + Math.sin(a * 2 + leg.side) * 2.4) * (0.45 + 0.55 * Math.sin(a * 1.5 + d * 9) ** 2);
    const round = row.round * grow;
    const x = Math.sin(a);
    const deep = Math.cos(a) * (lerp(row.hz, round * 1.06, row.split) + crease);
    out.set(leg.side * lerp(row.hx * Math.max(0, x), row.centre + x * (round + crease), row.split), row.y + row.sin * deep, row.z + row.cos * deep);
  };
  return {
    root, length: 9, rest: 2.95, view: { y: 0.56, r: 0.82, yaw: 0.55, pitch: 0.08 },
    play(t) {
      const walk = during(t, 1.2, 5.6, 0.6);
      const beat = (t - 1.2) * 5.4;
      const jump = bump(t, 6.1, 7);
      const crouch = bump(t, 5.7, 6.25) + bump(t, 6.9, 7.5) + Math.max(0, press(t, 0.66, 0.7)) * 0.8;
      let low = 0;
      legs.forEach((leg) => {
        const p = beat + (leg.side > 0 ? 0 : Math.PI);
        const swing = Math.sin(p) * 0.42 * walk + crouch * 0.42 + jump * 0.25;
        const bend = (0.1 + Math.max(0, Math.cos(p)) ** 1.5 * 0.95) * walk + crouch * 0.84 + jump * 0.9 + 0.02;
        const end = pose(leg, swing, bend);
        const flat = (Math.max(0, -Math.sin(p)) * 0.55 - Math.max(0, Math.sin(p)) * 0.22) * walk + jump * 0.5;
        row.d = -1;
        leg.foot.position.set(leg.side * 0.09, end.y - 0.112, end.z + 0.062);
        leg.foot.rotation.x = flat;
        leg.loft.shape((a, s, out) => place(leg, s * total, a, 1, out));
        // Rolled up twice at the ankle.
        leg.cuff.shape((a, s, out) => place(leg, total - 0.05 + s * 0.052, a, 1.13 + Math.sin(s * Math.PI) * 0.05, out));
        low = Math.min(low, end.y);
      });
      const drop = fall(t, 0, 1.1, 1.3) + ramp(t, 8.3, 8.95) * 1.5;
      it.position.y = -low + 0.115 + drop + jump * 0.26;
      it.rotation.y = Math.sin(beat) * 0.07 * walk + ramp(t, 6.1, 7) * Math.PI * 2;
      it.rotation.z = Math.sin(beat) * 0.018 * walk;
    },
  };
}
