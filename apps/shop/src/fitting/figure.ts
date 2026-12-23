import * as THREE from "three";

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

const rest: Pose = {
  spine: [0.02, 0, 0], head: [0.05, 0, 0],
  armL: [0.05, 0, 0.16], foreL: [-0.2, 0, -0.04], armR: [0.05, 0, -0.16], foreR: [-0.2, 0, 0.04],
  legL: [0, 0.08, 0.035], legR: [0, -0.08, -0.035], footL: [0, 0.1, 0], footR: [0, -0.1, 0],
};
export const poses = {
  rest,
  /** Reaching up into a jumper. */
  reach: { ...rest, spine: [-0.06, 0, 0], head: [0.1, 0, 0], armL: [0.12, 0, 2.86], foreL: [-0.12, 0, 0.06], armR: [0.12, 0, -2.86], foreR: [-0.12, 0, -0.06] },
  /** Arms back for a jacket to be held behind. */
  back: { ...rest, spine: [-0.1, 0, 0], armL: [0.72, 0, 0.42], foreL: [-0.05, 0, 0], armR: [0.72, 0, -0.42], foreR: [-0.05, 0, 0] },
  hips: { ...rest, spine: [0, 0.12, 0.05], head: [0, 0.25, -0.03], armL: [0.32, 0, 0.72], foreL: [-0.55, 0, -1.55], armR: [0.05, 0, -0.14], foreR: [-0.15, 0, 0], legL: [0, 0.2, 0.12], legR: [0, -0.05, -0.02] },
} satisfies Record<string, Pose>;

/** A jointed shop dummy. Everything it wears is hung on the same joints. */
export class Figure {
  root = new THREE.Group();
  bones = {} as Record<Joint, THREE.Object3D>;
  private from = {} as Record<Joint, THREE.Matrix4>;
  private speed = {} as Record<Joint, THREE.Vector3>;
  private skin: THREE.MeshPhysicalMaterial;
  /** The hips are cut from the trousers' cloth, so no seam can show. */
  readonly hips = new THREE.MeshPhysicalMaterial({ color: "#20222a", roughness: 0.9 });
  private arms: THREE.Object3D[] = [];
  private shoe: THREE.MeshPhysicalMaterial;
  private parts: THREE.BufferGeometry[] = [];

  constructor() {
    this.skin = new THREE.MeshPhysicalMaterial({ color: "#e9dcd3", roughness: 0.62, clearcoat: 0.12, clearcoatRoughness: 0.6 });
    this.shoe = new THREE.MeshPhysicalMaterial({ color: "#f4f2ee", roughness: 0.55 });
    for (const [name, [parent, x, y, z]] of Object.entries(joints) as [Joint, (typeof joints)[Joint]][]) {
      const bone = new THREE.Object3D();
      const base = parent ? joints[parent as Joint] : [null, 0, 0, 0];
      bone.position.set(x - (base[1] as number), y - (base[2] as number), z - (base[3] as number));
      (parent ? this.bones[parent as Joint] : this.root).add(bone);
      this.bones[name] = bone;
      this.speed[name] = new THREE.Vector3();
    }
    this.root.updateMatrixWorld(true);
    for (const name of Object.keys(joints) as Joint[]) this.from[name] = this.bones[name].matrixWorld.clone().invert();

    // Each part is drawn in standing position, then hung on its joint.
    const part = (joint: Joint, geometry: THREE.BufferGeometry, material = this.skin) => {
      geometry.applyMatrix4(this.from[joint]);
      this.parts.push(geometry);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = mesh.receiveShadow = true;
      this.bones[joint].add(mesh);
      if (/^(arm|fore)/.test(joint)) this.arms.push(mesh);
    };
    part("spine", loft([[1.05, 0.135, 0.095], [1.14, 0.138, 0.098], [1.26, 0.158, 0.112, 0.008], [1.36, 0.172, 0.112, 0.006], [1.43, 0.168, 0.088], [1.475, 0.105, 0.068, -0.006], [1.505, 0.056, 0.053, -0.006], [1.56, 0.045, 0.047, -0.004], [1.62, 0.04, 0.042, -0.002], [1.63, 0.001, 0.001, -0.002]], 44, 2.2));
    part("pelvis", loft([[1.1, 0.134, 0.094], [1.02, 0.148, 0.106], [0.95, 0.164, 0.116, -0.008], [0.88, 0.158, 0.108, -0.006], [0.84, 0.09, 0.07], [0.83, 0.001, 0.001]], 44, 2.2), this.hips);
    part("head", loft([[1.548, 0.001, 0.001, 0.03], [1.551, 0.026, 0.03, 0.03], [1.566, 0.046, 0.054, 0.028], [1.605, 0.062, 0.08, 0.018], [1.67, 0.076, 0.096, 0.008], [1.735, 0.075, 0.094, 0.002], [1.79, 0.054, 0.068, -0.002], [1.815, 0.001, 0.001, -0.002]], 40));
    for (const side of ["L", "R"] as const) {
      const sx = side === "L" ? 1 : -1;
      const at = (geometry: THREE.BufferGeometry, x: number, z = 0) => geometry.translate(sx * x, 0, z);
      part(`arm${side}`, at(loft([[1.47, 0.001, 0.001], [1.46, 0.03, 0.032], [1.42, 0.046, 0.05], [1.34, 0.046, 0.05], [1.2, 0.038, 0.04], [1.145, 0.036, 0.038], [1.115, 0.001, 0.001]], 26), 0.185));
      part(`fore${side}`, at(loft([[1.185, 0.001, 0.001], [1.165, 0.034, 0.036], [1.1, 0.038, 0.04], [1.0, 0.03, 0.031], [0.9, 0.022, 0.025], [0.875, 0.001, 0.001]], 26), 0.185));
      part(`hand${side}`, at(loft([[0.905, 0.018, 0.022], [0.87, 0.02, 0.036, 0.004], [0.82, 0.02, 0.043, 0.008], [0.76, 0.017, 0.036, 0.012], [0.722, 0.012, 0.024, 0.014], [0.712, 0.001, 0.001, 0.014]], 22), 0.185));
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
    { from: "spine", start: [0.06, 1.34, 0], to: [-0.06, 1.34, 0], radius: 0.108 },
    { from: "spine", start: [0.045, 1.18, 0], to: [-0.045, 1.18, 0], radius: 0.1 },
    { from: "pelvis", start: [0.06, 0.96, 0], to: [-0.06, 0.96, 0], radius: 0.112 },
    { from: "legL", start: [0.095, 0.88, 0], to: [0.095, 0.52, 0], radius: 0.088 },
    { from: "legR", start: [-0.095, 0.88, 0], to: [-0.095, 0.52, 0], radius: 0.088 },
    { from: "shinL", start: [0.095, 0.5, 0], to: [0.095, 0.2, 0], radius: 0.07 },
    { from: "shinR", start: [-0.095, 0.5, 0], to: [-0.095, 0.2, 0], radius: 0.07 },
  ];

  /** Arms inside long sleeves are not drawn, so an elbow never pokes through. */
  sleeved(covered: boolean) {
    for (const arm of this.arms) arm.visible = !covered;
  }

  /** Where a point drawn in standing position is now. */
  matrix(joint: Joint, out: THREE.Matrix4) {
    return out.multiplyMatrices(this.bones[joint].matrixWorld, this.from[joint]);
  }

  /** Every joint is a damped spring, so poses overshoot a little and settle. */
  ease(pose: Pose, delta: number, stiffness = 95, damping = 14) {
    const step = Math.min(delta, 1 / 40);
    for (const name of Object.keys(joints) as Joint[]) {
      const goal = pose[name] ?? [0, 0, 0];
      const now = this.bones[name].rotation;
      const v = this.speed[name];
      v.x += ((goal[0] - now.x) * stiffness - v.x * damping) * step;
      v.y += ((goal[1] - now.y) * stiffness - v.y * damping) * step;
      v.z += ((goal[2] - now.z) * stiffness - v.z * damping) * step;
      now.set(now.x + v.x * step, now.y + v.y * step, now.z + v.z * step);
    }
  }

  snap(pose: Pose) {
    for (const name of Object.keys(joints) as Joint[]) {
      this.bones[name].rotation.set(...(pose[name] ?? [0, 0, 0]));
      this.speed[name].set(0, 0, 0);
    }
  }

  dispose() {
    this.parts.forEach((g) => g.dispose());
    this.skin.dispose();
    this.shoe.dispose();
    this.hips.dispose();
  }
}
