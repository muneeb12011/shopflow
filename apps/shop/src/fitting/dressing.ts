import * as THREE from "three";
import { poses, type Hands, type Pose } from "./figure";
import type { Garment } from "./garment";

/**
 * How a person actually gets dressed. Each routine takes the seconds since it
 * began and sets three things: the body, the wrists, and how far on the garment is.
 * Wrist positions are in standing coordinates, so they follow the body as it leans.
 */
export interface Body {
  pose: Pose;
  hands: Hands;
  shrug: number;
}
export interface Routine {
  length: number;
  play: (t: number, garment: Garment) => Body;
}

type Key = [time: number, x: number, y: number, z: number];

const ramp = (t: number, from: number, to: number) => THREE.MathUtils.smootherstep(t, from, to);
const bump = (t: number, from: number, to: number) => Math.sin(THREE.MathUtils.clamp((t - from) / (to - from), 0, 1) * Math.PI);

/** A wrist path through a few keys, slowing into each one. */
function path(t: number, keys: Key[], side: 1 | -1) {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [a, b] = [keys[i], keys[i + 1]];
  const s = THREE.MathUtils.smoothstep(t, a[0], b[0]);
  return new THREE.Vector3(side * (a[1] + (b[1] - a[1]) * s), a[2] + (b[2] - a[2]) * s, a[3] + (b[3] - a[3]) * s);
}

const DOWN: [number, number, number] = [0.27, 0.92, 0.05];

/** Over the head: arms up into the sleeves, drop it over, head through, tug the hem. */
const pullOn: Routine = {
  length: 2.75,
  play(t, g) {
    const drop = Math.min(1, t / 0.7);
    g.fit.offset.set(0, 1.35 * (1 - drop) ** 2, 0);
    const on = ramp(t, 0.72, 1.7);
    g.fit.on = [on, ramp(t, 0.78, 1.76)];
    const caught = ramp(t, 0.45, 0.72);
    g.fit.held = [caught, caught];
    g.fit.free[0].set(0.2, 2.06, 0.03);
    g.fit.free[1].set(-0.2, 2.06, 0.03);
    g.fit.tug = bump(t, 2.0, 2.6);
    const keys: Key[] = [[0, ...DOWN], [0.5, 0.2, 1.95, 0.04], [1.45, 0.17, 1.95, 0.03], [1.85, 0.36, 1.42, 0.3], [2.12, 0.25, 1.05, 0.19], [2.45, 0.25, 0.99, 0.17], [2.75, ...DOWN]];
    const duck = bump(t, 0.9, 1.75);
    return {
      pose: { ...poses.rest, spine: [0.16 * duck - 0.05 * bump(t, 0.2, 1), 0, 0.03 * Math.sin(t * 7) * duck], head: [0.42 * duck - 0.16 * bump(t, 1.6, 2.1), 0.1 * bump(t, 1.6, 2.3), 0] },
      hands: { left: { at: path(t, keys, 1), pole: [0.7, -0.2, 0.5] }, right: { at: path(t - 0.04, keys, -1), pole: [-0.7, -0.2, 0.5] } },
      shrug: ramp(t, 0.2, 0.5) * (1 - ramp(t, 1.5, 1.9)) * 0.035,
    };
  },
};

/** An open front: right arm in, round the back, left arm in, shrug, close. */
const putOn: Routine = {
  length: 4.1,
  play(t, g) {
    const come = 1 - ramp(t, 0, 0.72);
    g.fit.offset.set(-1.9 * come, 0.3 * come, -0.5 * come);
    const right = ramp(t, 0.92, 1.6);
    const left = ramp(t, 1.72, 2.35);
    g.fit.on = [left, right];
    g.fit.held = [ramp(t, 1.5, 1.74), ramp(t, 0.72, 0.92)];
    g.fit.free[1].set(-0.2, 1.4, -0.26);
    g.fit.free[0].set(0.17, 1.4 - right * 0.14, -0.26 + right * 0.03);
    const loose = 1 - 0.42 * ramp(t, 2.25, 2.7);
    g.fit.open = [Math.min(loose, 1 - ramp(t, 2.85, 3.6)), Math.min(loose, 1 - ramp(t, 2.85, 3.6))];
    g.fit.tug = bump(t, 2.35, 2.8) * 0.6;
    const y = g.closing;
    const buttons: Key[] = [[2.45, 0.29, 0.98, 0.08], [2.8, 0.25, 1.14, 0.2], [3.1, 0.13, y - 0.01, 0.23], [3.45, 0.12, y - 0.1, 0.23], [3.7, 0.2, y - 0.12, 0.2], [4.1, ...DOWN]];
    const r: Key[] = [[0.2, ...DOWN], [0.72, 0.31, 1.16, -0.27], [1.0, 0.36, 1.12, -0.25], [1.42, 0.56, 1.14, 0.06], [1.8, 0.3, 0.95, 0.06], ...buttons];
    const l: Key[] = [[1.0, ...DOWN], [1.5, 0.3, 1.02, -0.27], [1.76, 0.34, 1.0, -0.25], [2.12, 0.55, 1.12, 0.05], ...buttons];
    const reachR = bump(t, 0.3, 1.6);
    const reachL = bump(t, 1.2, 2.3);
    const look = ramp(t, 2.7, 3.0) * (1 - ramp(t, 3.55, 3.95));
    const shrug = bump(t, 2.2, 2.62);
    return {
      pose: {
        ...poses.rest,
        pelvis: [0, -0.1 * reachR + 0.1 * reachL, 0],
        spine: [0.05 * reachR + 0.05 * reachL - 0.09 * shrug + 0.05 * look, -0.3 * reachR + 0.3 * reachL, 0.06 * reachR - 0.06 * reachL],
        head: [0.12 * reachR + 0.12 * reachL + 0.36 * look, -0.55 * reachR + 0.55 * reachL, 0],
      },
      hands: { left: { at: path(t, l, 1), pole: [0.6, -0.6, -0.5] }, right: { at: path(t, r, -1), pole: [-0.6, -0.6, -0.5] } },
      shrug: shrug * 0.04,
    };
  },
};

const pullOff: Routine = {
  length: 1.15,
  play(t, g) {
    const off = ramp(t, 0.28, 0.8);
    const from = g.start.on;
    g.fit.on = [from[0] * (1 - off), from[1] * (1 - off)];
    const loose = 1 - ramp(t, 0.76, 0.86);
    g.fit.held = [loose, loose];
    g.fit.free[0].set(0.24, 2.1, 0.05);
    g.fit.free[1].set(-0.24, 2.1, 0.05);
    const fly = Math.max(0, t - 0.72);
    g.fit.offset.copy(g.start.offset).add(new THREE.Vector3(fly * fly * 9, fly * 2.6, -fly * 0.6));
    const keys: Key[] = [[0, ...DOWN], [0.32, 0.2, 1.94, 0.05], [0.85, 0.24, 1.94, 0.05], [1.15, 0.4, 1.4, 0.16]];
    return {
      pose: { ...poses.rest, spine: [0.1 * bump(t, 0.2, 0.8), 0, 0], head: [0.3 * bump(t, 0.25, 0.8), 0, 0] },
      hands: { left: { at: path(t, keys, 1), pole: [0.7, -0.2, 0.5] }, right: { at: path(t, keys, -1), pole: [-0.7, -0.2, 0.5] } },
      shrug: 0.03 * bump(t, 0.1, 0.9),
    };
  },
};

const takeOff: Routine = {
  length: 1.25,
  play(t, g) {
    const { on, open, offset } = g.start;
    const part = ramp(t, 0, 0.34);
    g.fit.open = [Math.max(open[0], part), Math.max(open[1], part)];
    g.fit.on = [on[0] * (1 - ramp(t, 0.34, 0.86)), on[1] * (1 - ramp(t, 0.3, 0.82))];
    const loose = 1 - ramp(t, 0.84, 0.95);
    g.fit.held = [loose, loose];
    g.fit.free[0].set(0.24, 1.0, -0.4);
    g.fit.free[1].set(-0.24, 1.0, -0.4);
    const fly = Math.max(0, t - 0.82);
    g.fit.offset.copy(offset).add(new THREE.Vector3(fly * fly * 10, fly * 1.9, -fly));
    const keys: Key[] = [[0, 0.16, 1.2, 0.2], [0.28, 0.4, 1.08, 0.04], [0.62, 0.3, 1.0, -0.26], [0.92, 0.27, 1.02, -0.27], [1.25, ...DOWN]];
    return {
      pose: { ...poses.rest, spine: [-0.1 * bump(t, 0.1, 0.9), 0, 0], head: [0.1, 0.3 * bump(t, 0.2, 1), 0] },
      hands: { left: { at: path(t, keys, 1), pole: [0.6, -0.5, -0.5] }, right: { at: path(t, keys, -1), pole: [-0.6, -0.5, -0.5] } },
      shrug: 0.03 * bump(t, 0.1, 0.6),
    };
  },
};

export const routineFor = (garment: Garment, kind: "on" | "off") =>
  garment.overhead ? (kind === "on" ? pullOn : pullOff) : kind === "on" ? putOn : takeOff;

/** What the hands do once it is on. */
export function gesture(garment: Garment | null, t: number): Hands {
  const cut = garment?.spec.cut;
  const ease = (x: number, y: number, z: number, from: number, to: number, side: 1 | -1) =>
    path(t, [[0, ...DOWN], [from, x, y, z], [to, x, y, z], [to + 0.5, ...DOWN]], side);
  if (cut === "hoodie") {
    return { left: { at: ease(0.17, 0.99, 0.17, 0.5, 2.4, 1), pole: [0.8, -0.3, -0.5] }, right: { at: ease(0.17, 0.99, 0.17, 0.55, 2.4, -1), pole: [-0.8, -0.3, -0.5] } };
  }
  if (cut === "blazer") {
    // Straightens a cuff.
    return { left: { at: ease(0.09, 1.13, 0.27, 0.5, 1.9, 1), pole: [0.8, -0.6, 0] }, right: { at: ease(0.06, 1.05, 0.33, 0.55, 1.9, -1), pole: [-0.8, -0.6, 0] } };
  }
  if (cut === "tee") return { left: { at: ease(0.25, 1.02, 0.02, 0.5, 2.4, 1), pole: [0.9, 0.1, -0.4] } };
  // Holds the collar.
  return { right: { at: ease(0.2, 1.27, 0.2, 0.5, 2.2, -1), pole: [-0.6, -0.8, 0] } };
}
