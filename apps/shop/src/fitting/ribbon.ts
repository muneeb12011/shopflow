import * as THREE from "three";

const p = new THREE.Vector3();
const n = new THREE.Vector3();
const t = new THREE.Vector3();
const s = new THREE.Vector3();

/** What a ribbon needs to know about the body it lies on. */
export interface Ground {
  /** Moves a point out of the cloth beneath it, if it has sunk in. */
  lift: (point: THREE.Vector3, by: number, most?: number) => void;
  /** Straight out from the body at a point. */
  out: (point: THREE.Vector3, normal: THREE.Vector3) => void;
}

/** Where some of a ribbon is being led, by a hand or by a knot. Strength 0 leaves it to hang. */
export type Lead = (along: number, out: THREE.Vector3) => number;

/** A length of silk or belt that hangs, swings and can be led about. */
export class Ribbon {
  readonly mesh: THREE.Mesh;
  private at: THREE.Vector3[];
  private was: THREE.Vector3[];
  private readonly gap: number;

  constructor(readonly length: number, private nodes: number, private width: (along: number) => number, material: THREE.Material, private thick = 0.004, private keep = 0.95) {
    this.gap = length / nodes;
    this.at = Array.from({ length: nodes + 1 }, () => new THREE.Vector3());
    this.was = this.at.map((v) => v.clone());
    // Five points across, front and back, so it has an edge and a slight curve.
    const across = 10;
    const count = (nodes + 1) * across;
    const uv = new Float32Array(count * 2);
    const color = new Float32Array(count * 3);
    const index: number[] = [];
    for (let i = 0; i <= nodes; i++) {
      for (let c = 0; c < across; c++) {
        const k = i * across + c;
        const x = c < 5 ? c / 4 : (9 - c) / 4;
        uv.set([(x - 0.5) * width(i / nodes) * 14, (i * this.gap) * 14], k * 2);
        const shade = c < 5 ? (x === 0 || x === 1 ? 0.78 : 1) : 0.6;
        color.fill(shade, k * 3, k * 3 + 3);
        if (i < nodes) {
          const d = i * across + ((c + 1) % across);
          index.push(k, d, k + across, d, d + across, k + across);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    geometry.setAttribute("color", new THREE.BufferAttribute(color, 3));
    geometry.setIndex(index);
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }

  /** Hangs it straight down from a point, at rest. */
  drop(from: THREE.Vector3) {
    this.at.forEach((v, i) => {
      v.copy(from);
      v.y -= i * this.gap;
      this.was[i].copy(v);
    });
  }

  step(dt: number, anchor: THREE.Vector3, ground: Ground | null, lift: number, lead?: Lead, most?: number) {
    const { at, was, gap } = this;
    const fall = 7 * dt * dt;
    for (let i = 1; i < at.length; i++) {
      p.copy(at[i]);
      at[i].addScaledVector(n.copy(p).sub(was[i]), this.keep);
      at[i].y -= fall;
      was[i].copy(p);
      const strength = lead?.(i / this.nodes, n) ?? 0;
      if (strength > 0) at[i].lerp(n, strength);
    }
    for (let pass = 0; pass < 12; pass++) {
      at[0].copy(anchor);
      for (let i = 1; i < at.length; i++) {
        t.copy(at[i]).sub(at[i - 1]);
        const d = t.length() || 1e-6;
        const pull = (d - gap) / d;
        if (i === 1) at[i].addScaledVector(t, -pull);
        else {
          at[i].addScaledVector(t, -pull * 0.5);
          at[i - 1].addScaledVector(t, pull * 0.5);
        }
      }
      // A little stiffness: it bends, it does not crumple.
      for (let i = 2; i < at.length; i++) {
        t.copy(at[i]).sub(at[i - 2]);
        const d = t.length() || 1e-6;
        if (d < gap * 1.7) at[i].addScaledVector(t, ((gap * 1.7 - d) / d) * 0.3);
      }
      if (ground && pass % 3 === 2) for (let i = 1; i < at.length; i++) ground.lift(at[i], lift, most);
    }
    was[0].copy(anchor);
  }

  /** A point some length down it. */
  point(distance: number, out: THREE.Vector3) {
    const k = Math.min(this.nodes - 0.001, Math.max(0, distance / this.gap));
    const i = Math.floor(k);
    return out.copy(this.at[i]).lerp(this.at[i + 1], k - i);
  }

  /** Lays it along a path instead of letting it hang. */
  lay(path: (along: number, out: THREE.Vector3) => void) {
    this.at.forEach((v, i) => {
      path(i / this.nodes, v);
      this.was[i].copy(v);
    });
  }

  publish(ground: Ground) {
    const position = this.mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
    const last = this.at.length - 1;
    for (let i = 0; i <= last; i++) {
      t.copy(this.at[Math.min(last, i + 1)]).sub(this.at[Math.max(0, i - 1)]).normalize();
      ground.out(this.at[i], n);
      n.addScaledVector(t, -n.dot(t)).normalize();
      s.crossVectors(t, n);
      const half = this.width(i / this.nodes) / 2;
      for (let c = 0; c < 10; c++) {
        const x = c < 5 ? c / 2 - 1 : (9 - c) / 2 - 1;
        const up = (c < 5 ? this.thick : 0) * (1 - 0.7 * x * x) - half * 0.1 * x * x;
        p.copy(this.at[i]).addScaledVector(s, x * half).addScaledVector(n, up);
        position.setXYZ(i * 10 + c, p.x, p.y, p.z);
      }
    }
    position.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}
