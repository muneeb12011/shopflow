import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { disposeFabric, makeFabric } from "./fabric";

/** One ring of a lofted shape: height, half-width, half-depth, and how far it sits forward. */
export type Ring = [y: number, rx: number, rz: number, z?: number];

export function loft(rings: Ring[], segments = 40, power = 2) {
  const position: number[] = [];
  const index: number[] = [];
  const curve = new THREE.CatmullRomCurve3(rings.map(([y, rx, rz]) => new THREE.Vector3(rx, y, rz)), false, "centripetal");
  const depth = new THREE.CatmullRomCurve3(rings.map(([, , , z = 0], i) => new THREE.Vector3(i, z, 0)));
  const rows = rings.length * 6;
  const p = new THREE.Vector3();
  for (let r = 0; r <= rows; r++) {
    curve.getPoint(r / rows, p);
    const z = depth.getPoint(r / rows).y;
    for (let s = 0; s <= segments; s++) {
      const a = (s / segments) * Math.PI * 2;
      const sin = Math.sin(a);
      const cos = Math.cos(a);
      position.push(Math.sign(sin) * Math.abs(sin) ** (2 / power) * p.x, p.y, z + Math.sign(cos) * Math.abs(cos) ** (2 / power) * p.z);
      if (r < rows && s < segments) {
        const i = r * (segments + 1) + s;
        index.push(i, i + segments + 1, i + 1, i + 1, i + segments + 1, i + segments + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const joints = {
  pelvis: [null, 0, 0.98, 0],
  spine: ["pelvis", 0, 1.12, 0],
  head: ["spine", 0, 1.53, 0],
  armL: ["spine", 0.185, 1.43, 0],
  foreL: ["armL", 0.185, 1.15, 0],
  handL: ["foreL", 0.185, 0.89, 0],
  armR: ["spine", -0.185, 1.43, 0],
  foreR: ["armR", -0.185, 1.15, 0],
  handR: ["foreR", -0.185, 0.89, 0],
  legL: ["pelvis", 0.095, 0.93, 0],
  shinL: ["legL", 0.095, 0.5, 0],
  footL: ["shinL", 0.095, 0.08, 0],
  legR: ["pelvis", -0.095, 0.93, 0],
  shinR: ["legR", -0.095, 0.5, 0],
  footR: ["shinR", -0.095, 0.08, 0],
} as const satisfies Record<string, readonly [string | null, number, number, number]>;

export type Joint = keyof typeof joints;
export type Pose = Partial<Record<Joint, [x: number, y: number, z: number]>>;

/** Things cloth must stay outside of. */
export interface Limb {
  from: Joint;
  to: [number, number, number];
  start: [number, number, number];
  radius: number;
}

export interface Reach {
  /** Where the wrist goes, in standing coordinates. */
  at: THREE.Vector3;
  /** Which way the elbow points. */
  pole: [number, number, number];
}
export interface Hands {
  left?: Reach;
  right?: Reach;
}

const UPPER = 0.28;
const LOWER = 0.26;
const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const v3 = new THREE.Vector3();
const basis = new THREE.Matrix4();
const euler = new THREE.Euler();

/** Turns a wrist position into a shoulder and an elbow. */
function reach(shoulder: THREE.Vector3, { at, pole }: Reach, upper: THREE.Quaternion, fore: THREE.Quaternion) {
  const line = v1.copy(at).sub(shoulder);
  const d = THREE.MathUtils.clamp(line.length(), 0.08, UPPER + LOWER - 0.004);
  line.normalize();
  const out = v2.set(...pole);
  out.addScaledVector(line, -out.dot(line)).normalize();
  const along = (UPPER ** 2 + d * d - LOWER ** 2) / (2 * d);
  const high = Math.sqrt(Math.max(0, UPPER ** 2 - along ** 2));
  const y = line.clone().multiplyScalar(along).addScaledVector(out, high).multiplyScalar(-1 / UPPER);
  const z = out.negate().addScaledVector(y, -out.dot(y)).normalize();
  const x = v3.crossVectors(y, z);
  upper.setFromRotationMatrix(basis.makeBasis(x, y, z));
  const bend = Math.PI - Math.acos(THREE.MathUtils.clamp((UPPER ** 2 + LOWER ** 2 - d * d) / (2 * UPPER * LOWER), -1, 1));
  fore.setFromEuler(euler.set(-bend, 0, 0));
}

/** A head with a face, made by pushing a ball about. */
function sculptHead() {
  const g = new THREE.SphereGeometry(1, 72, 60);
  const p = g.getAttribute("position");
  const hump = (a: number, b: number, w: number) => Math.exp(-(((a - b) / w) ** 2));
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const face = THREE.MathUtils.smoothstep(z, 0.1, 0.8);
    const low = THREE.MathUtils.smoothstep(-y, 0.05, 1);
    const rx = 0.0755 * (1 - low * 0.3 + hump(y, 0.35, 0.4) * 0.03);
    const rz = 0.095 * (1 + (z < 0 ? 0.06 - low * 0.42 : 0));
    let push = 0;
    push -= hump(Math.abs(x), 0.36, 0.17) * hump(y, 0.1, 0.13) * 0.0065; // eyes
    push += hump(y, 0.32, 0.12) * hump(x, 0, 0.55) * 0.003; // brow
    push += hump(x, 0, 0.1 - y * 0.08) * THREE.MathUtils.smoothstep(-y, -0.24, 0.24) * (1 - THREE.MathUtils.smoothstep(-y, 0.27, 0.37)) * 0.015; // nose
    push += hump(Math.abs(x), 0.5, 0.18) * hump(y, -0.16, 0.18) * 0.004; // cheeks
    push += hump(x, 0, 0.24) * (hump(y, -0.5, 0.045) + hump(y, -0.6, 0.05)) * 0.0018; // lips
    push -= hump(x, 0, 0.2) * hump(y, -0.7, 0.05) * 0.003;
    push += hump(x, 0, 0.24) * hump(y, -0.86, 0.13) * 0.012; // chin
    p.setXYZ(i, x * rx, 1.69 + y * 0.122, z * rz + push * face + 0.012);
  }
  g.computeVertexNormals();
  return g;
}

/** Palm, four curled fingers and a thumb. */
function sculptHand(side: 1 | -1) {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(loft([[0.915, 0.019, 0.023], [0.885, 0.018, 0.03, 0.002], [0.845, 0.0165, 0.041, 0.004], [0.81, 0.0145, 0.042, 0.004], [0.79, 0.011, 0.038, 0.003], [0.784, 0.001, 0.001, 0.003]], 26, 2.4));
  const bone = (x: number, y: number, z: number, length: number, radius: number, curl: number, spread = 0) => {
    const g = new THREE.CapsuleGeometry(radius, length, 5, 12);
    g.translate(0, -length / 2, 0);
    g.rotateZ(curl);
    g.rotateX(spread);
    g.translate(x, y, z);
    parts.push(g);
    const end = new THREE.Vector3(0, -length, 0).applyEuler(new THREE.Euler(0, 0, curl)).applyEuler(new THREE.Euler(spread, 0, 0));
    return [x + end.x, y + end.y, z + end.z] as const;
  };
  [0.034, 0.013, -0.009, -0.029].forEach((z, i) => {
    const length = [0.03, 0.034, 0.031, 0.024][i];
    const r = [0.0088, 0.0092, 0.0088, 0.0078][i];
    const a = bone(0, 0.8, z, length, r, -0.22 - i * 0.05);
    const b = bone(a[0], a[1], a[2], length * 0.78, r * 0.94, -0.6 - i * 0.06);
    bone(b[0], b[1], b[2], length * 0.55, r * 0.86, -0.9 - i * 0.06);
  });
  const t = bone(0, 0.87, 0.028, 0.036, 0.0105, -0.25, -0.75);
  bone(t[0], t[1], t[2], 0.026, 0.009, -0.35, -0.35);
  return parts.map((g) => g.scale(side, 1, 1).translate(side * 0.185, 0, 0)).map((g) => {
    if (side < 0) {
      const index = g.getIndex()!;
      for (let i = 0; i < index.count; i += 3) {
        const a = index.getX(i);
        index.setX(i, index.getX(i + 1));
        index.setX(i + 1, a);
      }
    }
    g.computeVertexNormals();
    return g;
  });
}

const rest: Pose = {
  spine: [0.02, 0, 0], head: [0.05, 0, 0],
  armL: [0.05, 0, 0.16], foreL: [-0.2, 0, -0.04], armR: [0.05, 0, -0.16], foreR: [-0.2, 0, 0.04],
  legL: [0, 0.08, 0.035], legR: [0, -0.08, -0.035], footL: [0, 0.1, 0], footR: [0, -0.1, 0],
};
export const poses = {
  rest,
  hips: { ...rest, spine: [0, 0.12, 0.05], head: [0, 0.25, -0.03], armL: [0.32, 0, 0.72], foreL: [-0.55, 0, -1.55], armR: [0.05, 0, -0.14], foreR: [-0.15, 0, 0], legL: [0, 0.2, 0.12], legR: [0, -0.05, -0.02] },
} satisfies Record<string, Pose>;

/** A jointed shop dummy. Everything it wears is hung on the same joints. */
export class Figure {
  root = new THREE.Group();
  bones = {} as Record<Joint, THREE.Object3D>;
  private from = {} as Record<Joint, THREE.Matrix4>;
  private lag = {} as Record<Joint, THREE.Quaternion>;
  private goal = new THREE.Quaternion();
  private goal2 = new THREE.Quaternion();
  /** How far the shoulders are lifted. */
  shrug = 0;
  private speed = {} as Record<Joint, THREE.Vector3>;
  private skin: THREE.MeshPhysicalMaterial;
  /** The hips are cut from the trousers' cloth, so no seam can show. */
  readonly hips = makeFabric("canvas", "#ffffff", [6, 6]);
  private arms: THREE.Object3D[] = [];
  private balls: THREE.Object3D[] = [];
  private shoe: THREE.MeshPhysicalMaterial;
  private parts: THREE.BufferGeometry[] = [];

  constructor() {
    this.skin = new THREE.MeshPhysicalMaterial({ color: "#d9c6b8", roughness: 0.62, clearcoat: 0.12, clearcoatRoughness: 0.6 });
    this.shoe = new THREE.MeshPhysicalMaterial({ color: "#f4f2ee", roughness: 0.55 });
    for (const [name, [parent, x, y, z]] of Object.entries(joints) as [Joint, (typeof joints)[Joint]][]) {
      const bone = new THREE.Object3D();
      const base = parent ? joints[parent as Joint] : [null, 0, 0, 0];
      bone.position.set(x - (base[1] as number), y - (base[2] as number), z - (base[3] as number));
      (parent ? this.bones[parent as Joint] : this.root).add(bone);
      this.bones[name] = bone;
      this.lag[name] = new THREE.Quaternion();
      this.speed[name] = new THREE.Vector3();
    }
    this.root.updateMatrixWorld(true);
    for (const name of Object.keys(joints) as Joint[]) this.from[name] = this.bones[name].matrixWorld.clone().invert();

    // Each part is drawn in standing position, then hung on its joint.
    const part = (joint: Joint, geometry: THREE.BufferGeometry, material = this.skin) => {
      geometry.applyMatrix4(this.from[joint]);
      this.parts.push(geometry);
      if (material === this.hips) {
        const count = geometry.getAttribute("position").count;
        geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(count * 3).fill(0.96), 3));
        geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
      }
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = mesh.receiveShadow = true;
      this.bones[joint].add(mesh);
      if (/^(arm|fore)/.test(joint)) this.arms.push(mesh);
    };
    part("spine", loft([[1.05, 0.135, 0.095], [1.14, 0.138, 0.098], [1.26, 0.158, 0.112, 0.008], [1.36, 0.172, 0.112, 0.006], [1.43, 0.168, 0.088], [1.475, 0.105, 0.068, -0.006], [1.505, 0.056, 0.053, -0.006], [1.56, 0.045, 0.047, -0.004], [1.62, 0.04, 0.042, -0.002], [1.63, 0.001, 0.001, -0.002]], 44, 2.2));
    part("pelvis", loft([[1.068, 0.166, 0.121], [1.066, 0.171, 0.126], [1.03, 0.174, 0.129], [1.0, 0.179, 0.134], [0.94, 0.185, 0.137], [0.89, 0.176, 0.128], [0.85, 0.12, 0.1], [0.83, 0.001, 0.001]], 44, 2.2), this.hips);
    part("head", sculptHead());
    for (const side of [1, -1]) {
      const ear = new THREE.SphereGeometry(1, 18, 16);
      ear.scale(0.008, 0.028, 0.017).rotateY(side * 0.35).translate(side * 0.078, 1.688, -0.004);
      part("head", ear);
    }
    for (const side of ["L", "R"] as const) {
      const sx: 1 | -1 = side === "L" ? 1 : -1;
      const at = (geometry: THREE.BufferGeometry, x: number, z = 0) => geometry.translate(sx * x, 0, z);
      part(`arm${side}`, at(loft([[1.455, 0.001, 0.001], [1.445, 0.03, 0.032], [1.41, 0.045, 0.05], [1.34, 0.046, 0.05], [1.2, 0.038, 0.04], [1.145, 0.036, 0.038], [1.115, 0.001, 0.001]], 26), 0.185));
      part(`fore${side}`, at(loft([[1.185, 0.001, 0.001], [1.165, 0.034, 0.036], [1.1, 0.038, 0.04], [1.0, 0.03, 0.031], [0.9, 0.022, 0.025], [0.875, 0.001, 0.001]], 26), 0.185));
      // One piece each, so a hand is a single draw.
      const pieces = sculptHand(sx).map((piece) => {
        piece.deleteAttribute("uv");
        return piece;
      });
      part(`hand${side}`, mergeGeometries(pieces)!);
      pieces.forEach((piece) => piece.dispose());
      const ball = new THREE.SphereGeometry(0.046, 28, 20);
      ball.scale(1, 1, 1.1).translate(sx * 0.178, 1.42, 0);
      part(`arm${side}`, ball);
      this.balls.push(this.bones[`arm${side}`].children.at(-1)!);
      part(`leg${side}`, at(loft([[0.96, 0.001, 0.001], [0.93, 0.07, 0.085], [0.84, 0.08, 0.092], [0.68, 0.066, 0.074], [0.52, 0.05, 0.054], [0.47, 0.001, 0.001]], 30), 0.095), this.hips);
      part(`shin${side}`, at(loft([[0.54, 0.001, 0.001], [0.515, 0.046, 0.05], [0.4, 0.05, 0.056, -0.012], [0.25, 0.038, 0.042, -0.006], [0.1, 0.03, 0.034], [0.07, 0.001, 0.001]], 30), 0.095), this.hips);
      const shoe = loft([[-0.11, 0.001, 0.001, 0.03], [-0.095, 0.036, 0.03, 0.035], [-0.02, 0.04, 0.05, 0.05], [0.07, 0.047, 0.036, 0.034], [0.14, 0.042, 0.028, 0.028], [0.175, 0.001, 0.001, 0.02]], 30, 2.5);
      shoe.rotateX(Math.PI / 2);
      shoe.translate(sx * 0.095, 0.072, 0.03);
      shoe.computeVertexNormals();
      part(`foot${side}`, shoe, this.shoe);
    }
  }

  readonly limbs: Limb[] = [
    { from: "pelvis", start: [0.055, 1.045, 0], to: [-0.055, 1.045, 0], radius: 0.122 },
    { from: "spine", start: [0.06, 1.34, 0], to: [-0.06, 1.34, 0], radius: 0.108 },
    { from: "spine", start: [0.045, 1.18, 0], to: [-0.045, 1.18, 0], radius: 0.1 },
    { from: "pelvis", start: [0.06, 0.96, 0], to: [-0.06, 0.96, 0], radius: 0.13 },
    { from: "legL", start: [0.095, 0.88, 0], to: [0.095, 0.52, 0], radius: 0.107 },
    { from: "legR", start: [-0.095, 0.88, 0], to: [-0.095, 0.52, 0], radius: 0.107 },
    { from: "shinL", start: [0.095, 0.5, 0], to: [0.095, 0.2, 0], radius: 0.08 },
    { from: "shinR", start: [-0.095, 0.5, 0], to: [-0.095, 0.2, 0], radius: 0.08 },
  ];

  readonly skull: Limb = { from: "head", start: [0, 1.64, 0.01], to: [0, 1.74, 0.01], radius: 0.098 };

  /** Arms inside long sleeves are not drawn, so an elbow never pokes through. */
  sleeved(covered: boolean, shoulders: boolean) {
    for (const arm of this.arms) arm.visible = !covered;
    for (const ball of this.balls) ball.visible = !covered && !shoulders;
  }

  /** Where a point drawn in standing position is now. */
  matrix(joint: Joint, out: THREE.Matrix4) {
    return out.multiplyMatrices(this.bones[joint].matrixWorld, this.from[joint]);
  }

  /** The body is a set of damped springs, so poses overshoot a little and settle. Arms follow the hands. */
  ease(pose: Pose, hands: Hands, delta: number, stiffness = 95, damping = 14) {
    const step = Math.min(delta, 1 / 40);
    for (const name of Object.keys(joints) as Joint[]) {
      if (/^(arm|fore)/.test(name)) continue;
      const goal = pose[name] ?? [0, 0, 0];
      const now = this.bones[name].rotation;
      const v = this.speed[name];
      v.x += ((goal[0] - now.x) * stiffness - v.x * damping) * step;
      v.y += ((goal[1] - now.y) * stiffness - v.y * damping) * step;
      v.z += ((goal[2] - now.z) * stiffness - v.z * damping) * step;
      now.set(now.x + v.x * step, now.y + v.y * step, now.z + v.z * step);
    }
    const follow = 1 - Math.exp(-step * Math.max(20, Math.sqrt(stiffness) * 2.4));
    for (const side of ["L", "R"] as const) {
      const arm = this.bones[`arm${side}`];
      const fore = this.bones[`fore${side}`];
      arm.position.y = 0.31 + this.shrug;
      const hand = side === "L" ? hands.left : hands.right;
      if (hand) reach(new THREE.Vector3(side === "L" ? 0.185 : -0.185, 1.43 + this.shrug, 0), hand, this.goal, this.goal2);
      else {
        this.goal.setFromEuler(euler.set(...(pose[`arm${side}`] ?? [0, 0, 0])));
        this.goal2.setFromEuler(euler.set(...(pose[`fore${side}`] ?? [0, 0, 0])));
      }
      for (const [bone, goal] of [[arm, this.goal], [fore, this.goal2]] as const) {
        const lag = this.lag[bone === arm ? (`arm${side}` as const) : (`fore${side}` as const)];
        lag.slerp(goal, follow);
        bone.quaternion.slerp(lag, follow);
      }
    }
  }

  /** How bent an elbow is, 0 to about 2.5. */
  bend(side: 1 | -1) {
    return 2 * Math.acos(Math.min(1, Math.abs(this.bones[side > 0 ? "foreL" : "foreR"].quaternion.w)));
  }

  snap(pose: Pose) {
    for (const name of Object.keys(joints) as Joint[]) {
      this.bones[name].rotation.set(...(pose[name] ?? [0, 0, 0]));
      this.lag[name].copy(this.bones[name].quaternion);
      this.speed[name].set(0, 0, 0);
    }
  }

  dispose() {
    this.parts.forEach((g) => g.dispose());
    this.skin.dispose();
    this.shoe.dispose();
    disposeFabric(this.hips);
  }
}
