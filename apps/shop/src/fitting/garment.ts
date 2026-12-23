import * as THREE from "three";
import { disposeFabric, makeFabric } from "./fabric";
import type { Figure, Joint } from "./figure";
import type { Cut, Wearable } from "./wardrobe";

interface Shape {
  hem: number;
  ease: number;
  /** Sleeve length as a share of the arm. */
  sleeve: number;
  open: boolean;
  /** Where the front closes, from collar (0) to hem (1). Above it the front falls open. */
  button: number;
  quilt?: number;
  ribbed?: boolean;
  flare?: number;
  collar: "none" | "stand" | "lapel" | "shirt" | "hood" | "rib";
  weight: number;
}

const shapes: Record<Cut, Shape> = {
  front: { hem: 1.0, ease: 0.006, sleeve: 0, open: false, button: 0, collar: "rib", weight: 1 },
  tee: { hem: 0.86, ease: 0.016, sleeve: 0.36, open: false, button: 0, collar: "rib", weight: 0.8 },
  hoodie: { hem: 0.86, ease: 0.036, sleeve: 0.99, open: false, button: 0, collar: "hood", ribbed: true, weight: 1 },
  bomber: { hem: 0.9, ease: 0.036, sleeve: 0.99, open: true, button: 0.1, collar: "stand", ribbed: true, weight: 0.8 },
  biker: { hem: 0.92, ease: 0.026, sleeve: 0.99, open: true, button: 0.42, collar: "lapel", weight: 1.3 },
  trucker: { hem: 0.92, ease: 0.026, sleeve: 0.99, open: true, button: 0.12, collar: "shirt", weight: 1.2 },
  puffer: { hem: 0.88, ease: 0.05, sleeve: 0.99, open: true, button: 0.03, quilt: 7, collar: "stand", weight: 0.7 },
  parka: { hem: 0.72, ease: 0.046, sleeve: 0.99, open: true, button: 0.06, flare: 0.02, collar: "hood", weight: 1 },
  blazer: { hem: 0.8, ease: 0.024, sleeve: 0.97, open: true, button: 0.5, flare: 0.008, collar: "lapel", weight: 1 },
  coat: { hem: 0.5, ease: 0.036, sleeve: 0.99, open: true, button: 0.36, flare: 0.045, collar: "lapel", weight: 1.1 },
  wrap: { hem: 0.46, ease: 0.036, sleeve: 0.99, open: true, button: 0.4, flare: 0.085, collar: "lapel", weight: 1 },
};

const NECK = 1.525;
const SHOULDER = 1.43;
const ARM = 0.59;
const smooth = THREE.MathUtils.smoothstep;
const lerp = THREE.MathUtils.lerp;

/** Half-width and half-depth of the body at a height, over the shoulders and down to the knee. */
const outline: [number, number, number][] = [
  [1.525, 0.064, 0.064], [1.505, 0.082, 0.07], [1.485, 0.12, 0.078], [1.462, 0.162, 0.088], [1.43, 0.186, 0.1], [1.38, 0.19, 0.114], [1.3, 0.18, 0.12],
  [1.2, 0.162, 0.112], [1.1, 0.152, 0.106], [1.0, 0.162, 0.118], [0.92, 0.174, 0.124], [0.8, 0.178, 0.122], [0.6, 0.18, 0.12], [0.4, 0.18, 0.12],
];
function bodyAt(y: number): [number, number] {
  for (let i = 1; i < outline.length; i++) {
    const [y1, a1, b1] = outline[i];
    const [y0, a0, b0] = outline[i - 1];
    if (y >= y1) {
      const t = (y - y1) / (y0 - y1);
      return [lerp(a1, a0, t), lerp(b1, b0, t)];
    }
  }
  return [0.18, 0.12];
}

/** A sheet of cloth: a grid of points that each want to be somewhere on the body and get there with some lag. */
class Sheet {
  readonly count: number;
  home: Float32Array;
  at: Float32Array;
  was: Float32Array;
  goal: Float32Array;
  hold: Float32Array;
  joints: [Joint, Float32Array][] = [];
  geometry = new THREE.BufferGeometry();
  constructor(readonly cols: number, readonly rows: number, readonly closed: boolean, u: number, v: number) {
    this.count = (cols + 1) * (rows + 1);
    this.home = new Float32Array(this.count * 3);
    this.at = new Float32Array(this.count * 3);
    this.was = new Float32Array(this.count * 3);
    this.goal = new Float32Array(this.count * 3);
    this.hold = new Float32Array(this.count);
    
    const uv = new Float32Array(this.count * 2);
    const index: number[] = [];
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const i = this.id(c, r);
        uv[i * 2] = (c / cols) * u;
        uv[i * 2 + 1] = (1 - r / rows) * v;
        if (r < rows && c < cols) index.push(i, i + cols + 1, i + 1, i + 1, i + cols + 1, i + cols + 2);
      }
    }
    this.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.count * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(this.count * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(this.count * 3).fill(1), 3));
    this.geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    this.geometry.setIndex(index);
  }
  id(c: number, r: number) {
    return r * (this.cols + 1) + c;
  }
  shade(i: number, v: number) {
    (this.geometry.getAttribute("color") as THREE.BufferAttribute).setXYZ(i, v, v, v);
  }
  weigh(joint: Joint, weight: (i: number) => number) {
    this.joints.push([joint, Float32Array.from({ length: this.count }, (_, i) => weight(i))]);
  }
  /** Copies the simulation to the mesh, joining the seam of closed sheets. */
  publish() {
    const position = this.geometry.getAttribute("position") as THREE.BufferAttribute;
    (position.array as Float32Array).set(this.at);
    position.needsUpdate = true;
    this.geometry.computeVertexNormals();
    if (!this.closed) return;
    const n = this.geometry.getAttribute("normal") as THREE.BufferAttribute;
    for (let r = 0; r <= this.rows; r++) {
      const a = this.id(0, r);
      const b = this.id(this.cols, r);
      const x = n.getX(a) + n.getX(b);
      const y = n.getY(a) + n.getY(b);
      const z = n.getZ(a) + n.getZ(b);
      const d = Math.hypot(x, y, z) || 1;
      n.setXYZ(a, x / d, y / d, z / d);
      n.setXYZ(b, x / d, y / d, z / d);
    }
  }
}

/** Something sewn on: pockets, lapels, zips. It rides on a sheet wherever the sheet goes. */
interface Patch {
  sheet: Sheet;
  geometry: THREE.BufferGeometry;
  /** Column, row and lift for each point. */
  spots: Float32Array;
}

const m = new THREE.Matrix4();
const p = new THREE.Vector3();
const q = new THREE.Vector3();
const a = new THREE.Vector3();
const b = new THREE.Vector3();

export class Garment {
  group = new THREE.Group();
  /** 0 is held above or behind the figure, 1 is on. */
  worn = 0;
  /** Extra lift while it flies in or is thrown off. */
  offset = new THREE.Vector3(0, 0, 0);
  /** Worn beneath something: pulled in so it does not poke through. */
  tucked = 0;
  readonly overhead: boolean;
  readonly long: boolean;
  private slack = 0;
  private shape: Shape;
  private sheets: Sheet[] = [];
  private torso: Sheet;
  private sleeves: { sheet: Sheet; side: 1 | -1 }[] = [];
  private patches: Patch[] = [];
  private pins: { mesh: THREE.Object3D; sheet: Sheet; c: number; r: number; lift: number }[] = [];
  private fixed: { mesh: THREE.Mesh; joint: Joint }[] = [];
  private materials: THREE.Material[] = [];
  private geometries: THREE.BufferGeometry[] = [];

  constructor(readonly spec: Pick<Wearable, "cut" | "cloth" | "color" | "trim" | "tie">, private figure: Figure) {
    const shape = (this.shape = shapes[spec.cut]);
    this.overhead = !shape.open;
    this.long = shape.sleeve > 0.5;
    const cloth = makeFabric(spec.cloth, spec.color, spec.cloth === "windowpane" ? [1, 1] : spec.cloth === "leather" ? [4, 4] : [2, 2]);
    this.materials.push(cloth);

    this.torso = this.cutTorso();
    this.addMesh(this.torso.geometry, cloth);
    if (shape.sleeve > 0) for (const side of [1, -1] as const) {
      const sheet = this.cutSleeve(side);
      this.sleeves.push({ sheet, side });
      this.addMesh(sheet.geometry, cloth);
    }
    this.dressUp(cloth);
  }

  private addMesh(geometry: THREE.BufferGeometry, material: THREE.Material) {
    this.geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    return mesh;
  }

  /** How far the front edge sits from the middle, in radians, at a share of the way down. */
  private gap(v: number) {
    const { open, button, collar } = this.shape;
    if (!open) return 0;
    const above = button > 0 ? Math.max(0, 1 - v / button) : 0;
    const cutaway = this.spec.cut === "blazer" ? Math.max(0, (v - 0.68) / 0.32) ** 2 * 0.42 : this.spec.cut === "coat" ? Math.max(0, (v - 0.55) / 0.45) * 0.1 : 0;
    return (collar === "lapel" ? above ** 0.8 * 0.92 : above * 0.5) + cutaway - (collar === "lapel" ? 0.12 : 0.015);
  }

  private cutTorso() {
    const { hem, ease, open, quilt, ribbed, flare = 0, weight } = this.shape;
    const cols = 64;
    const rows = 44;
    const sheet = new Sheet(cols, rows, !open, 4.4, ((NECK - hem) / 0.68) * 3);
    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      // More rows over the shoulder, where the shape turns.
      const y = lerp(NECK, hem, v < 0.3 ? v * 0.62 : 0.186 + ((v - 0.3) / 0.7) * 0.814);
      const share = (NECK - y) / (NECK - hem);
      let [rx, rz] = bodyAt(y);
      const loose = ease * smooth(NECK - y, 0, 0.1) + 0.006;
      const down = Math.max(0, 1.05 - y) / 0.6;
      rx += loose + flare * down;
      rz += loose + flare * down;
      if (quilt && y < 1.47) {
        const puff = Math.abs(Math.sin(((1.47 - y) / (1.47 - hem)) * Math.PI * quilt)) ** 0.55 * (this.spec.color === "#1e2023" ? 0.012 : 0.026);
        rx += puff;
        rz += puff;
      }
      const cuff = ribbed ? smooth(v, 0.9, 0.94) : 0;
      rx -= cuff * (ease + 0.002);
      rz -= cuff * (ease - 0.004);
      const gap = this.gap(share);
      for (let c = 0; c <= cols; c++) {
        const t = open ? lerp(gap, Math.PI * 2 - gap, c / cols) : (c / cols) * Math.PI * 2;
        const sin = Math.sin(t);
        const cos = Math.cos(t);
        const i = sheet.id(c, r);
        // One front crosses over the other.
        const cross = open && c < 4 ? 0.007 * (1 - c / 4) : 0;
        sheet.home[i * 3] = Math.sign(sin) * Math.abs(sin) ** 0.86 * (rx + cross);
        sheet.home[i * 3 + 1] = y - (1 - Math.abs(sin)) * smooth(y, 1.44, 1.52) * (cos > 0 ? 0.03 : 0.004);
        sheet.home[i * 3 + 2] = Math.sign(cos) * Math.abs(cos) ** 0.92 * (rz + cross) + 0.004;
        // Firm at the shoulders, loose at the hem and the open edges.
        const firm = lerp(0.62, 0.05 * weight, smooth(share, 0.1, 0.85));
        sheet.hold[i] = Math.max(cuff * 0.3, open && share > 0.4 && (c < 5 || c > cols - 5) ? firm * 0.8 : firm);
        const rib = cuff > 0.5 ? (c % 2 ? 0.8 : 0.94) : 1;
        sheet.shade(i, quilt && y < 1.47 ? 0.74 + 0.26 * Math.abs(Math.sin(((1.47 - y) / (1.47 - hem)) * Math.PI * quilt)) ** 0.4 : rib);
      }
    }
    const height = (i: number) => sheet.home[i * 3 + 1];
    const side = (i: number) => smooth(sheet.home[i * 3], -0.05, 0.05);
    const spine = (i: number) => smooth(height(i), 1.0, 1.14);
    const thigh = (i: number) => smooth(0.95 - height(i), 0, 0.35) * 0.62;
    sheet.weigh("spine", spine);
    sheet.weigh("pelvis", (i) => (1 - spine(i)) * (1 - thigh(i)));
    sheet.weigh("legL", (i) => (1 - spine(i)) * thigh(i) * side(i));
    sheet.weigh("legR", (i) => (1 - spine(i)) * thigh(i) * (1 - side(i)));
    this.sheets.push(sheet);
    return sheet;
  }

  private cutSleeve(side: 1 | -1) {
    const { ease, sleeve, quilt, ribbed, weight } = this.shape;
    const cols = 26;
    const rows = 34;
    const sheet = new Sheet(cols, rows, true, 1.4, 2.4 * sleeve);
    const length = ARM * sleeve;
    const puffy = this.spec.color === "#1e2023" ? 0.008 : 0.018;
    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      const top = SHOULDER + 0.04 + ease * 0.4;
      const y = top - v * (length + top - SHOULDER);
      const cap = Math.min(1, v / 0.13);
      let radius = lerp(0.068, 0.036, Math.min(1, (v * length) / ARM)) + ease * 0.66;
      if (sleeve < 0.5) radius += 0.012 * v;
      radius *= Math.sqrt(1 - (1 - cap) ** 2);
      if (quilt && v > 0.1) radius += Math.abs(Math.sin(v * Math.PI * quilt)) ** 0.55 * puffy;
      const cuff = ribbed ? smooth(v, 0.88, 0.92) : 0;
      radius = lerp(radius, 0.031, cuff);
      for (let c = 0; c <= cols; c++) {
        const t = (c / cols) * Math.PI * 2;
        const i = sheet.id(c, r);
        sheet.home[i * 3] = side * 0.185 + Math.sin(t) * radius;
        // The cap leans in to meet the slope of the shoulder.
        sheet.home[i * 3 + 1] = y - Math.sin(t) * side * radius * 0.42 * (1 - smooth(v, 0.05, 0.3));
        sheet.home[i * 3 + 2] = Math.cos(t) * radius * 1.06;
        sheet.hold[i] = Math.max(cuff * 0.5, lerp(0.7, 0.16 * weight, smooth(v, 0.05, 0.6)));
        sheet.shade(i, cuff > 0.5 ? (c % 2 ? 0.8 : 0.94) : quilt && v > 0.1 ? 0.76 + 0.24 * Math.abs(Math.sin(v * Math.PI * quilt)) ** 0.4 : 1);
      }
    }
    const elbow = (i: number) => smooth(1.2 - sheet.home[i * 3 + 1], 0, 0.1);
    const socket = (i: number) => smooth(sheet.home[i * 3 + 1], 1.42, 1.5) * 0.45;
    sheet.weigh("spine", (i) => socket(i));
    sheet.weigh(side > 0 ? "armL" : "armR", (i) => (1 - elbow(i)) * (1 - socket(i)));
    sheet.weigh(side > 0 ? "foreL" : "foreR", elbow);
    this.sheets.push(sheet);
    return sheet;
  }

  /** The row at a height, and the column at an angle from the front (positive is the figure's left). */
  private row(y: number) {
    let r = 0;
    while (r < this.torso.rows && this.torso.home[this.torso.id(16, r) * 3 + 1] > y) r++;
    return r;
  }
  private col(angle: number, y: number) {
    const share = (NECK - y) / (NECK - this.shape.hem);
    const gap = this.gap(share);
    const t = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    return this.shape.open ? THREE.MathUtils.clamp(((t - gap) / (Math.PI * 2 - gap * 2)) * this.torso.cols, 0, this.torso.cols) : (t / (Math.PI * 2)) * this.torso.cols;
  }

  /** Sews a shape on. `where` maps its own 0..1 square to column, row and lift. */
  private sew(material: THREE.Material, across: number, down: number, where: (s: number, t: number) => [number, number, number], shade?: (s: number, t: number) => number, sheet = this.torso) {
    const count = (across + 1) * (down + 1);
    const spots = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    const color = new Float32Array(count * 3).fill(1);
    const index: number[] = [];
    for (let j = 0; j <= down; j++) {
      for (let i = 0; i <= across; i++) {
        const k = j * (across + 1) + i;
        spots.set(where(i / across, j / down), k * 3);
        uv.set([(i / across) * 0.5, (j / down) * 0.5], k * 2);
        if (shade) color.fill(shade(i / across, j / down), k * 3, k * 3 + 3);
        if (i < across && j < down) index.push(k, k + across + 1, k + 1, k + 1, k + across + 1, k + across + 2);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    geometry.setAttribute("color", new THREE.BufferAttribute(color, 3));
    geometry.setIndex(index);
    this.patches.push({ sheet, geometry, spots });
    this.addMesh(geometry, material);
  }

  private pocket(material: THREE.Material, angle: number, top: number, width: number, height: number, slant = 0) {
    const edge = (s: number, t: number) => (s < 0.06 || s > 0.94 || t < 0.06 || t > 0.94 ? 0.66 : 1);
    this.sew(material, 16, 14, (s, t) => {
      const y = top - t * height;
      const rim = Math.min(1, Math.min(s, 1 - s, t, 1 - t) * 16);
      return [this.col(angle + (s - 0.5) * width * (1 + slant * t), y), this.fine(y), 0.002 + rim * 0.007];
    }, edge);
  }

  /** Row as a fraction, for smooth outlines. */
  private fine(y: number) {
    const { home, rows } = this.torso;
    const at = (r: number) => home[this.torso.id(16, r) * 3 + 1];
    if (y >= at(0)) return 0;
    for (let r = 1; r <= rows; r++) if (y >= at(r)) return r - (y - at(r)) / (at(r - 1) - at(r));
    return rows;
  }

  private button(material: THREE.Material, angle: number, y: number, size = 0.011) {
    const geometry = new THREE.CylinderGeometry(size, size, 0.005, 20);
    geometry.rotateX(Math.PI / 2);
    this.geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    this.group.add(mesh);
    this.pins.push({ mesh, sheet: this.torso, c: this.col(angle, y), r: this.fine(y), lift: 0.012 });
  }

  private hang(joint: Joint, geometry: THREE.BufferGeometry, material: THREE.Material) {
    if (!geometry.getAttribute("color")) {
      geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(geometry.getAttribute("position").count * 3).fill(1), 3));
    }
    const mesh = this.addMesh(geometry, material);
    mesh.matrixAutoUpdate = false;
    this.fixed.push({ mesh, joint });
  }

  private dressUp(cloth: THREE.Material) {
    const { cut, trim, tie, color } = this.spec;
    const { collar, hem, button, ease } = this.shape;
    const hard = new THREE.MeshPhysicalMaterial({ color: trim, roughness: 0.4, metalness: cut === "biker" ? 0.9 : 0.05, vertexColors: true, side: THREE.DoubleSide });
    this.materials.push(hard);
    const contrast = makeFabric(cut === "trucker" ? "canvas" : this.spec.cloth, trim);
    this.materials.push(contrast);
    const buttonAt = lerp(NECK, hem, button);

    if (collar === "rib" || collar === "stand") {
      // A band standing up from the neck.
      const tall = collar === "rib" ? 0.012 : cut === "puffer" ? 0.072 : 0.034;
      const open = this.shape.open ? 0.1 : 0;
      const rings = 10;
      const around = 48;
      const position: number[] = [];
      const shade: number[] = [];
      const index: number[] = [];
      for (let j = 0; j <= rings; j++) {
        const t = j / rings;
        for (let i = 0; i <= around; i++) {
          const angle = lerp(open, Math.PI * 2 - open, i / around);
          const front = Math.max(0, Math.cos(angle));
          const puff = cut === "puffer" ? Math.sin(t * Math.PI) * 0.02 : 0;
          const wide = 0.071 + ease * 0.16 + puff + (1 - t) * 0.006;
          position.push(Math.sin(angle) * wide, NECK - 0.01 + t * tall - front * 0.026 * (1 - t * 0.35), Math.cos(angle) * wide + 0.002);
          const s = collar === "stand" && cut === "bomber" ? (i % 2 ? 0.8 : 0.94) : 0.94;
          shade.push(s, s, s);
          if (i < around && j < rings) {
            const k = j * (around + 1) + i;
            index.push(k, k + 1, k + around + 1, k + 1, k + around + 2, k + around + 1);
          }
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute("color", new THREE.Float32BufferAttribute(shade, 3));
      geometry.setAttribute("uv", new THREE.Float32BufferAttribute(position.filter((_, i) => i % 3 < 2).map((v) => v * 4), 2));
      geometry.setIndex(index);
      geometry.computeVertexNormals();
      this.hang("spine", geometry, cloth);
    }

    if (collar === "hood") {
      // A hood lying down: a soft roll round the neck that drops into a pouch at the back.
      const around = 56;
      const section = 22;
      const position: number[] = [];
      const index: number[] = [];
      for (let i = 0; i <= around; i++) {
        const angle = lerp(-2.75, 2.75, i / around); // 0 is the back
        const back = Math.cos(angle / 1.75) ** 2;
        const pouch = Math.max(0, Math.cos(angle)) ** 1.6;
        for (let j = 0; j <= section; j++) {
          const t = (j / section) * Math.PI * 2;
          const thick = 0.02 + back * 0.024;
          const out = 0.084 + back * 0.022 + Math.cos(t) * thick * (1 + pouch * 0.35);
          const crease = 1 + Math.sin(t * 3 + angle * 4) * 0.05 * back;
          const y = NECK - 0.002 + back * 0.024 - (1 - back) * 0.045 + Math.sin(t) * thick * (1.15 + pouch * 1.4) * crease - pouch * 0.05 * (1 - Math.sin(t)) * 0.9;
          position.push(-Math.sin(angle) * out * crease, y, -Math.cos(angle) * out * crease - pouch * 0.012);
          if (i < around && j < section) {
            const k = i * (section + 1) + j;
            index.push(k, k + 1, k + section + 1, k + 1, k + section + 2, k + section + 1);
          }
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute("uv", new THREE.Float32BufferAttribute(position.filter((_, i) => i % 3 < 2).map((v) => v * 4), 2));
      geometry.setIndex(index);
      geometry.computeVertexNormals();
      this.hang("spine", geometry, cloth);
      if (cut === "hoodie") {
        for (const side of [1, -1]) {
          const cord = (t: number) => 1.46 - t * 0.17;
          this.sew(hard, 2, 18, (s, t) => [this.col(side * (0.3 + t * 0.05) + (s - 0.5) * 0.05, cord(t)), this.fine(cord(t)), 0.011 + (s === 0.5 ? 0.006 : 0)]);
        }
      }
    }

    if (collar === "lapel") {
      // Folded back along the front edge, widest at the notch, gone at the button.
      const wide = cut === "blazer" ? 0.5 : 0.62;
      for (const side of [1, -1]) {
        this.sew(cloth, 8, 26, (s, t) => {
          const y = lerp(1.475, buttonAt, t);
          const share = (NECK - y) / (NECK - hem);
          const edge = this.gap(share);
          const notch = t < 0.3 && t > 0.235 ? 0.6 : 1;
          const width = wide * Math.sin(Math.min(1, t / 0.32) * Math.PI * 0.5) ** 0.5 * (1 - smooth(t, 0.34, 1) ** 1.2) * notch;
          return [this.col(side * (edge + width * s), y), this.fine(y), 0.006 + Math.sin(s * Math.PI) * 0.009 + s * 0.006];
        }, (s) => (s > 0.9 ? 0.72 : 0.96));
      }
      this.foldedCollar(cloth, 0.05, 1.1);
    }
    if (collar === "shirt") this.foldedCollar(contrast, 0.06, 0.34);

    if (cut === "hoodie") this.pocket(cloth, 0, 1.06, 1.35, 0.15, 0.28);
    if (cut === "bomber" || cut === "puffer" || cut === "parka") {
      this.sew(hard, 2, 40, (s, t) => {
        const y = lerp(1.47, hem + 0.012, t);
        return [this.col((s - 0.5) * 0.07 + 0.001, y), this.fine(y), 0.009 + (s === 0.5 ? 0.004 : 0)];
      }, (_, t) => (Math.round(t * 40) % 2 ? 0.7 : 1));
    }
    if (cut === "parka") for (const side of [1, -1]) {
      this.pocket(cloth, side * 0.78, 1.32, 0.55, 0.12);
      this.pocket(cloth, side * 0.78, 1.0, 0.72, 0.17);
      this.pocket(cloth, side * 0.78, 1.33, 0.6, 0.04);
      this.pocket(cloth, side * 0.78, 1.01, 0.78, 0.05);
    }
    if (cut === "trucker") {
      for (const side of [1, -1]) {
        this.pocket(cloth, side * 0.72, 1.33, 0.52, 0.12);
        this.pocket(cloth, side * 0.72, 1.335, 0.56, 0.045);
        this.sew(contrast, 1, 24, (s, t) => { const y = lerp(1.2, 0.97, t); return [this.col(side * (0.95 - t * 0.35) + s * 0.03, y), this.fine(y), 0.004]; });
      }
      for (let k = 0; k < 6; k++) this.button(hard, 0.05, 1.43 - k * 0.088, 0.009);
    }
    if (cut === "biker") {
      this.sew(hard, 2, 30, (s, t) => { const y = lerp(buttonAt, hem + 0.01, t); return [this.col(0.12 + (s - 0.5) * 0.07, y), this.fine(y), 0.011]; }, (_, t) => (Math.round(t * 30) % 2 ? 0.6 : 1));
      for (const side of [1, -1]) this.sew(hard, 10, 1, (s, t) => { const y = 1.09 - s * 0.075 * 1 - t * 0.009; return [this.col(side * (1.0 - s * 0.36), y), this.fine(y), 0.009]; });
      this.sew(cloth, 60, 4, (s, t) => { const y = hem + 0.052 - t * 0.04; return [s * this.torso.cols, this.fine(y), 0.012]; }, (_, t) => (t < 0.1 || t > 0.9 ? 0.6 : 1));
    }
    if (cut === "blazer") {
      for (const side of [1, -1]) this.pocket(cloth, side * 0.86, 0.985, 0.62, 0.045);
      this.button(hard, 0.02, buttonAt - 0.012);
      this.button(hard, 0.02, buttonAt - 0.105);
      const square = new THREE.MeshPhysicalMaterial({ color: "#f7f7fb", roughness: 0.9, vertexColors: true, side: THREE.DoubleSide });
      this.materials.push(square);
      this.sew(square, 6, 3, (s, t) => { const y = 1.345 - t * 0.026 + (s === 0.5 ? 0.01 : 0) * (1 - t); return [this.col(0.72 + (s - 0.5) * 0.26, y), this.fine(y), 0.007]; });
    }
    if (cut === "coat") {
      for (const side of [1, -1]) this.pocket(cloth, side * 0.86, 0.97, 0.66, 0.055);
      for (let k = 0; k < 3; k++) this.button(hard, 0.04, buttonAt - 0.012 - k * 0.11, 0.014);
    }
    if (cut === "wrap") {
      const belt = 1.075;
      this.sew(contrast, 64, 5, (s, t) => [s * this.torso.cols, this.fine(belt + 0.024 - t * 0.048), 0.011 + Math.sin(t * Math.PI) * 0.005], (_, t) => (t < 0.1 || t > 0.9 ? 0.7 : 1));
      for (const [lean, long] of [[0.16, 0.26], [-0.02, 0.2]]) {
        this.sew(contrast, 3, 16, (s, t) => { const y = belt - t * long; return [this.col(0.16 + lean * t + (s - 0.5) * 0.24, y), this.fine(y), 0.02 - t * 0.006]; });
      }
      this.sew(contrast, 6, 6, (s, t) => { const y = belt + 0.032 - t * 0.064; return [this.col(0.16 + (s - 0.5) * 0.3, y), this.fine(y), 0.016 + Math.sin(s * Math.PI) * Math.sin(t * Math.PI) * 0.018]; });
    }
    if (tie && cut === "front") {
      // Shirts worn under a suit carry the tie.
      const silk = makeFabric("satin", tie);
      this.materials.push(silk);
      const width = (t: number) => (t < 0.09 ? 0.3 - t * 1.2 : 0.17 + t * 0.2);
      this.sew(silk, 6, 30, (s, t) => { const y = lerp(1.487, 1.05, t); return [this.col((s - 0.5) * width(t), y), this.fine(y), 0.007 + Math.sin(s * Math.PI) * (t < 0.09 ? 0.016 : 0.005)]; });
      const shirt = makeFabric("suiting", color);
      this.materials.push(shirt);
      this.foldedCollar(shirt, 0.036, 0.16);
    }
  }

  /** A collar that stands at the neck and folds over, open by `mouth` at the front. */
  private foldedCollar(material: THREE.Material, fall: number, mouth: number) {
    const around = 44;
    const section = 10;
    const position: number[] = [];
    const index: number[] = [];
    const { ease } = this.shape;
    for (let i = 0; i <= around; i++) {
      const angle = lerp(mouth, Math.PI * 2 - mouth, i / around);
      const front = Math.max(0, Math.cos(angle));
      const point = Math.exp(-(((Math.min(i, around - i)) / 5) ** 2));
      for (let j = 0; j <= section; j++) {
        const t = j / section;
        const up = t < 0.4 ? t / 0.4 : 1 - ((t - 0.4) / 0.6);
        const out = t < 0.4 ? 0.066 : 0.066 + ((t - 0.4) / 0.6) * (0.036 + ease * 0.7);
        const y = NECK - 0.012 + (t < 0.4 ? up * 0.034 : 0.034 - ((t - 0.4) / 0.6) * (fall + point * 0.022)) - front * 0.04;
        position.push(Math.sin(angle) * (out + ease * 0.25), y, Math.cos(angle) * (out + ease * 0.2) + front * 0.012);
        if (i < around && j < section) {
          const k = i * (section + 1) + j;
          index.push(k, k + section + 1, k + 1, k + 1, k + section + 1, k + section + 2);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(position.filter((_, i) => i % 3 < 2).map((v) => v * 4), 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    this.hang("spine", geometry, material);
  }

  /** Where every point of the cloth should be for the current pose. */
  private aim() {
    const off = 1 - this.worn;
    const spread = this.overhead ? 0 : Math.sin(Math.min(1, off) * Math.PI) * 0.5;
    for (const sheet of this.sheets) {
      sheet.goal.fill(0);
      const sleeve = sheet !== this.torso;
      for (const [joint, weight] of sheet.joints) {
        this.figure.matrix(joint, m);
        const e = m.elements;
        for (let i = 0; i < sheet.count; i++) {
          const w = weight[i];
          if (w < 0.001) continue;
          const k = i * 3;
          let x = sheet.home[k];
          let y = sheet.home[k + 1];
          let z = sheet.home[k + 2];
          if (this.tucked) {
            const cx = sleeve ? Math.sign(x) * 0.185 : 0;
            x = cx + (x - cx) * (1 - this.tucked * 0.1);
            z *= 1 - this.tucked * 0.1;
          }
          if (sleeve) y -= off * (ARM + 0.3); // slides on over the hand
          else if (!this.overhead) x += Math.sign(x) * spread * Math.max(0, z) * 1.4;
          sheet.goal[k] += (e[0] * x + e[4] * y + e[8] * z + e[12]) * w;
          sheet.goal[k + 1] += (e[1] * x + e[5] * y + e[9] * z + e[13]) * w;
          sheet.goal[k + 2] += (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
        }
      }
      if (!sleeve && off > 0) {
        this.lift(off, p);
        for (let k = 0; k < sheet.goal.length; k += 3) {
          sheet.goal[k] += p.x;
          sheet.goal[k + 1] += p.y;
          sheet.goal[k + 2] += p.z;
        }
      }
      if (this.offset.lengthSq() > 0) {
        for (let k = 0; k < sheet.goal.length; k += 3) {
          sheet.goal[k] += this.offset.x;
          sheet.goal[k + 1] += this.offset.y;
          sheet.goal[k + 2] += this.offset.z;
        }
      }
    }
  }

  private lift(off: number, out: THREE.Vector3) {
    out.set(0, this.overhead ? off * 0.95 : -off * 0.12, this.overhead ? 0 : -off * 0.62);
    return out.applyQuaternion(this.figure.root.quaternion);
  }

  /** Drops the cloth straight onto its goal, with no history. */
  settle() {
    this.aim();
    for (const sheet of this.sheets) {
      sheet.at.set(sheet.goal);
      sheet.was.set(sheet.goal);
    }
  }

  carry(rise: number) {
    if (Math.abs(rise) < 1e-6) return;
    for (const { at, was } of this.sheets) {
      for (let k = 1; k < at.length; k += 3) {
        at[k] += rise;
        was[k] += rise;
      }
    }
  }

  step(dt: number) {
    // Held firmly while it goes on, then let loose.
    this.slack = this.worn < 0.999 || this.offset.y > 0.001 ? 0 : Math.min(1, this.slack + dt * 2.2);
    const grip = 0.42 * (1 - this.slack);
    this.aim();
    const gravity = 3.4 * dt * dt;
    const limbs = this.figure.limbs.map((limb) => {
      this.figure.matrix(limb.from, m);
      return { a: a.set(...limb.start).applyMatrix4(m).clone(), b: b.set(...limb.to).applyMatrix4(m).clone(), r: limb.radius + 0.008 };
    });
    for (const sheet of this.sheets) {
      const { at, was, goal, hold } = sheet;
      const sleeve = sheet !== this.torso;
      for (let i = 0; i < sheet.count; i++) {
        const h = 1 - (1 - Math.max(grip, hold[i])) ** (dt * 90);
        for (let k = i * 3; k < i * 3 + 3; k++) {
          const now = at[k];
          at[k] += (now - was[k]) * (0.93 - grip * 0.8) + (goal[k] - now) * h;
          was[k] = now;
        }
        at[i * 3 + 1] -= gravity * (1 - hold[i]);
      }
      // Neighbours keep the distance they have on the goal, which is what makes folds rather than stretch.
      for (let pass = 0; pass < 3; pass++) {
        for (let r = sleeve ? 4 : 6; r <= sheet.rows; r++) {
          for (let c = 0; c <= sheet.cols; c++) {
            const i = sheet.id(c, r) * 3;
            if (c < sheet.cols) this.tie(at, goal, i, i + 3, 0.5, 0.5);
            this.tie(at, goal, sheet.id(c, r - 1) * 3, i, 0.25, 0.75);
          }
        }
      }
      if (!sleeve && this.worn > 0.98) {
        for (let r = 10; r <= sheet.rows; r++) {
          for (let c = 0; c <= sheet.cols; c++) {
            const i = sheet.id(c, r) * 3;
            for (const limb of limbs) {
              p.set(at[i], at[i + 1], at[i + 2]);
              q.copy(limb.b).sub(limb.a);
              const t = THREE.MathUtils.clamp(a.copy(p).sub(limb.a).dot(q) / q.lengthSq(), 0, 1);
              q.multiplyScalar(t).add(limb.a);
              const d = p.distanceTo(q);
              if (d >= limb.r || d < 1e-5) continue;
              const push = (limb.r - d) / d;
              at[i] += (p.x - q.x) * push;
              at[i + 1] += (p.y - q.y) * push;
              at[i + 2] += (p.z - q.z) * push;
            }
          }
        }
      }
      if (sheet.closed) {
        for (let r = 0; r <= sheet.rows; r++) {
          const i = sheet.id(0, r) * 3;
          const j = sheet.id(sheet.cols, r) * 3;
          for (let k = 0; k < 3; k++) at[i + k] = at[j + k] = (at[i + k] + at[j + k]) / 2;
        }
      }
    }
  }

  private tie(at: Float32Array, goal: Float32Array, i: number, j: number, wi: number, wj: number) {
    const gx = goal[j] - goal[i];
    const gy = goal[j + 1] - goal[i + 1];
    const gz = goal[j + 2] - goal[i + 2];
    const length = Math.sqrt(gx * gx + gy * gy + gz * gz);
    const x = at[j] - at[i];
    const y = at[j + 1] - at[i + 1];
    const z = at[j + 2] - at[i + 2];
    const d = Math.sqrt(x * x + y * y + z * z) || 1e-6;
    const k = ((d - length) / d) * 0.7;
    at[i] += x * k * wi; at[i + 1] += y * k * wi; at[i + 2] += z * k * wi;
    at[j] -= x * k * wj; at[j + 1] -= y * k * wj; at[j + 2] -= z * k * wj;
  }

  private spot(sheet: Sheet, c: number, r: number, position: Float32Array, normal: Float32Array, lift: number, out: THREE.Vector3) {
    const c0 = Math.min(sheet.cols - 1, Math.floor(c));
    const r0 = Math.min(sheet.rows - 1, Math.floor(r));
    const s = c - c0;
    const t = r - r0;
    out.set(0, 0, 0);
    q.set(0, 0, 0);
    for (const [cc, rr, w] of [[c0, r0, (1 - s) * (1 - t)], [c0 + 1, r0, s * (1 - t)], [c0, r0 + 1, (1 - s) * t], [c0 + 1, r0 + 1, s * t]]) {
      const i = sheet.id(cc, rr) * 3;
      out.x += position[i] * w; out.y += position[i + 1] * w; out.z += position[i + 2] * w;
      q.x += normal[i] * w; q.y += normal[i + 1] * w; q.z += normal[i + 2] * w;
    }
    q.normalize();
    return out.addScaledVector(q, lift);
  }

  publish() {
    for (const sheet of this.sheets) sheet.publish();
    const buffers = (sheet: Sheet) => [sheet.at, sheet.geometry.getAttribute("normal").array as Float32Array] as const;
    for (const patch of this.patches) {
      const position = patch.geometry.getAttribute("position") as THREE.BufferAttribute;
      const [at, normal] = buffers(patch.sheet);
      for (let i = 0; i < position.count; i++) {
        this.spot(patch.sheet, patch.spots[i * 3], patch.spots[i * 3 + 1], at, normal, patch.spots[i * 3 + 2], p);
        position.setXYZ(i, p.x, p.y, p.z);
      }
      position.needsUpdate = true;
      patch.geometry.computeVertexNormals();
    }
    for (const pin of this.pins) {
      const [at, normal] = buffers(pin.sheet);
      this.spot(pin.sheet, pin.c, pin.r, at, normal, pin.lift, p);
      pin.mesh.position.copy(p);
      pin.mesh.lookAt(p.add(q));
    }
    const off = 1 - this.worn;
    this.lift(off, p);
    for (const { mesh, joint } of this.fixed) {
      this.figure.matrix(joint, mesh.matrix);
      const e = mesh.matrix.elements;
      e[12] += p.x + this.offset.x;
      e[13] += p.y + this.offset.y;
      e[14] += p.z + this.offset.z;
    }
  }

  dispose() {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach(disposeFabric);
    this.group.removeFromParent();
  }
}

/** Trousers: always on, change colour with the outfit, bend with the legs. */
export class Trousers {
  group = new THREE.Group();
  private sheets: { sheet: Sheet; geometry: THREE.BufferGeometry }[] = [];
  material = new THREE.MeshPhysicalMaterial({ color: "#20222a", roughness: 0.9, sheen: 0.4, side: THREE.DoubleSide, vertexColors: true });

  constructor(private figure: Figure) {
    for (const side of [1, -1] as const) {
      const cols = 28;
      const rows = 46;
      const sheet = new Sheet(cols, rows, true, 1, 3);
      for (let r = 0; r <= rows; r++) {
        const v = r / rows;
        const y = lerp(1.06, 0.085, v);
        const hip = smooth(y, 0.8, 0.9);
        // Above the crotch each leg opens into half of the waist.
        const [bx, bz] = bodyAt(Math.max(y, 0.92));
        const leg = lerp(0.062, 0.1, smooth(y, 0.1, 0.85));
        const stack = y < 0.2 ? Math.sin(y * 150) * 0.004 : 0;
        for (let c = 0; c <= cols; c++) {
          const t = (c / cols) * Math.PI * 2;
          const i = sheet.id(c, r);
          const sin = Math.sin(t);
          const x = side * 0.097 + sin * (leg + stack);
          const wx = side * bx * 0.5 + sin * (bx * 0.5 + 0.012);
          sheet.home[i * 3] = lerp(x, wx, hip);
          sheet.home[i * 3 + 1] = y;
          sheet.home[i * 3 + 2] = lerp(Math.cos(t) * (leg * 1.08 + stack), Math.cos(t) * (bz + 0.008) * Math.sqrt(Math.max(0.05, 1 - ((wx / (bx + 0.014)) ** 2) * 0.86)), hip) - 0.002;
          sheet.shade(i, v > 0.985 || (Math.abs(c - cols / 4) < 0.6 && side > 0) ? 0.86 : 1);
        }
      }
      const y = (i: number) => sheet.home[i * 3 + 1];
      const thigh = (i: number) => 1 - smooth(y(i), 0.83, 0.98);
      const shin = (i: number) => smooth(0.56 - y(i), 0, 0.12);
      sheet.weigh("pelvis", (i) => 1 - thigh(i));
      sheet.weigh(side > 0 ? "legL" : "legR", (i) => thigh(i) * (1 - shin(i)));
      sheet.weigh(side > 0 ? "shinL" : "shinR", (i) => thigh(i) * shin(i));
      const mesh = new THREE.Mesh(sheet.geometry, this.material);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.sheets.push({ sheet, geometry: sheet.geometry });
    }
  }

  update() {
    for (const { sheet } of this.sheets) {
      sheet.at.fill(0);
      for (const [joint, weight] of sheet.joints) {
        const e = this.figure.matrix(joint, m).elements;
        for (let i = 0; i < sheet.count; i++) {
          const w = weight[i];
          if (w < 0.001) continue;
          const k = i * 3;
          const x = sheet.home[k];
          const y = sheet.home[k + 1];
          const z = sheet.home[k + 2];
          sheet.at[k] += (e[0] * x + e[4] * y + e[8] * z + e[12]) * w;
          sheet.at[k + 1] += (e[1] * x + e[5] * y + e[9] * z + e[13]) * w;
          sheet.at[k + 2] += (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
        }
      }
      sheet.publish();
    }
  }

  dispose() {
    this.sheets.forEach((s) => s.geometry.dispose());
    this.material.dispose();
  }
}
