import * as THREE from "three";
import { disposeFabric, makeFabric } from "./fabric";
import type { Figure, Joint } from "./figure";
import type { Cloth, Cut, Wearable } from "./wardrobe";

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
  base: { hem: 0.99, ease: 0.008, sleeve: 0.34, open: false, button: 0, collar: "rib", weight: 1 },
  shirt: { hem: 0.99, ease: 0.01, sleeve: 1.035, open: false, button: 0, collar: "shirt", weight: 1 },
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

/** How readily each fabric creases. */
const softness: Record<Cloth, number> = { jersey: 1, wool: 0.75, herringbone: 0.75, windowpane: 0.5, suiting: 0.5, satin: 1.15, leather: 0.95, nylon: 0.35, denim: 0.8, canvas: 0.95 };

/** Creases run round the body with rounded tops and sharp valleys, and never line up. */
function crumple(t: number, y: number, spacing: number, slant: number, seed: number) {
  const b = (y * Math.PI) / spacing + slant * Math.cos(t) + 1.7 * Math.sin(2 * t + seed + y * 6) + 0.6 * Math.sin(3 * t - y * 13 + seed * 2.1) + 0.7 * Math.sin(y * 17 + seed * 3.3);
  const patch = Math.max(0, 0.45 + 0.6 * Math.sin(2 * t + y * 27 + seed * 1.7 + 1.6 * Math.sin(t + y * 15)));
  return (Math.abs(Math.sin(b)) ** 0.75 - 0.6) * patch;
}
const near = (v: number, at: number, width: number) => Math.exp(-(((v - at) / width) ** 2));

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

/** Smooth normals, straight on the arrays: this runs for every garment on every frame. */
function smoothNormals(geometry: THREE.BufferGeometry) {
  let attribute = geometry.getAttribute("normal") as THREE.BufferAttribute | undefined;
  const p = geometry.getAttribute("position").array;
  if (!attribute) {
    attribute = new THREE.BufferAttribute(new Float32Array(p.length), 3).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("normal", attribute);
  }
  const n = attribute.array as Float32Array;
  const index = geometry.getIndex()!.array;
  n.fill(0);
  for (let f = 0; f < index.length; f += 3) {
    const a = index[f] * 3, b = index[f + 1] * 3, c = index[f + 2] * 3;
    const ux = p[c] - p[b], uy = p[c + 1] - p[b + 1], uz = p[c + 2] - p[b + 2];
    const vx = p[a] - p[b], vy = p[a + 1] - p[b + 1], vz = p[a + 2] - p[b + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    n[a] += x; n[a + 1] += y; n[a + 2] += z;
    n[b] += x; n[b + 1] += y; n[b + 2] += z;
    n[c] += x; n[c + 1] += y; n[c + 2] += z;
  }
  for (let i = 0; i < n.length; i += 3) {
    const d = 1 / (Math.sqrt(n[i] * n[i] + n[i + 1] * n[i + 1] + n[i + 2] * n[i + 2]) || 1);
    n[i] *= d; n[i + 1] *= d; n[i + 2] *= d;
  }
  attribute.needsUpdate = true;
}

/** A sheet of cloth: a grid of points that each want to be somewhere on the body and get there with some lag. */
class Sheet {
  readonly count: number;
  home: Float32Array;
  at: Float32Array;
  was: Float32Array;
  goal: Float32Array;
  local: Float32Array;
  hold: Float32Array;
  joints: [Joint, Float32Array][] = [];
  geometry = new THREE.BufferGeometry();
  constructor(readonly cols: number, readonly rows: number, readonly closed: boolean, u: number, v: number) {
    this.count = (cols + 1) * (rows + 1);
    this.home = new Float32Array(this.count * 3);
    this.at = new Float32Array(this.count * 3);
    this.was = new Float32Array(this.count * 3);
    this.goal = new Float32Array(this.count * 3);
    this.local = new Float32Array(this.count * 3);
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
    smoothNormals(this.geometry);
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

/** How far on something is. Everything at rest means fully worn. Pairs are left, right. */
export interface Fit {
  /** 0 with the armhole at the fingertips, 1 at the shoulder. */
  on: [number, number];
  /** 0 with the armhole hanging at `free`, 1 with the hand in it. */
  held: [number, number];
  free: [THREE.Vector3, THREE.Vector3];
  open: [number, number];
  offset: THREE.Vector3;
  tug: number;
}

/** Shoulder to fingertips. */
const REACH = 0.7;
const TIP = SHOULDER - REACH;
const fine = typeof matchMedia === "undefined" || matchMedia("(min-width: 768px) and (pointer: fine)").matches;
const TORSO: [number, number] = fine ? [96, 72] : [56, 40];
const SLEEVE: [number, number] = fine ? [32, 58] : [18, 30];

const m = new THREE.Matrix4();
const m2 = new THREE.Matrix4();
const upper = new THREE.Matrix4();
const fore = new THREE.Matrix4();
const p = new THREE.Vector3();
const q = new THREE.Vector3();
const a = new THREE.Vector3();
const b = new THREE.Vector3();

export class Garment {
  group = new THREE.Group();
  fit: Fit = { on: [1, 1], held: [1, 1], free: [new THREE.Vector3(), new THREE.Vector3()], open: [0, 0], offset: new THREE.Vector3(), tug: 0 };
  /** Where it was when it started coming off. */
  start = { on: [1, 1] as [number, number], open: [0, 0] as [number, number], offset: new THREE.Vector3() };
  /** Worn beneath something: pulled in, and not worth simulating. */
  tucked = 0;
  covered = false;
  /** Height of the first button or zip pull. */
  readonly closing: number;
  private hood: THREE.Mesh | null = null;
  private hoodUp = 0;
  private hoodSpeed = 0;
  private flat: { t: Float32Array; rx: Float32Array; rz: Float32Array; share: Float32Array } | null = null;
  private crease: Float32Array[] = [];
  private shift: [THREE.Vector3, THREE.Vector3] = [new THREE.Vector3(), new THREE.Vector3()];
  readonly overhead: boolean;
  readonly long: boolean;
  private slack = 0;
  private shape: Shape;
  private sheets: Sheet[] = [];
  private torso: Sheet;
  private sleeves: { sheet: Sheet; side: 1 | -1; mesh: THREE.Mesh }[] = [];
  private patches: Patch[] = [];
  private pins: { mesh: THREE.Object3D; sheet: Sheet; c: number; r: number; lift: number }[] = [];
  private fixed: { mesh: THREE.Mesh; joint: Joint }[] = [];
  private materials: THREE.Material[] = [];
  private geometries: THREE.BufferGeometry[] = [];

  constructor(readonly spec: Pick<Wearable, "cut" | "cloth" | "color" | "trim" | "tie">, private figure: Figure) {
    const shape = (this.shape = shapes[spec.cut]);
    this.overhead = !shape.open;
    this.long = shape.sleeve > 0.5;
    this.closing = lerp(NECK, shape.hem, Math.max(0.3, shape.button));
    const cloth = makeFabric(spec.cloth, spec.color, spec.cloth === "windowpane" ? [1, 1] : spec.cloth === "leather" ? [6, 6] : [4, 4]);
    this.materials.push(cloth);

    this.torso = this.cutTorso();
    // Inside out, it is darker: that is the lining.
    const lined = cloth.clone();
    lined.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n  if (!gl_FrontFacing) diffuseColor.rgb *= 0.42;");
    };
    this.materials.push(lined);
    this.addMesh(this.torso.geometry, lined);
    for (const side of [1, -1] as const) {
      const sheet = this.cutSleeve(side);
      this.sleeves.push({ sheet, side, mesh: this.addMesh(sheet.geometry, lined) });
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
    const { cut } = this.spec;
    const [cols, rows] = TORSO;
    const soft = softness[this.spec.cloth];
    const long = hem < 0.75;
    const edge = cols / 13;
    const sheet = new Sheet(cols, rows, !open, 4.4, ((NECK - hem) / 0.68) * 3);
    const flat = (this.flat = { t: new Float32Array(sheet.count), rx: new Float32Array(sheet.count), rz: new Float32Array(sheet.count), share: new Float32Array(sheet.count) });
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
      rx -= cuff * (ease - 0.018);
      rz -= cuff * (ease - 0.018);
      const gap = this.gap(share);
      for (let c = 0; c <= cols; c++) {
        const t = open ? lerp(gap, Math.PI * 2 - gap, c / cols) : (c / cols) * Math.PI * 2;
        const sin = Math.sin(t);
        const cos = Math.cos(t);
        const i = sheet.id(c, r);
        // One front crosses over the other.
        const cross = open && c < edge ? 0.007 * (1 - c / edge) : 0;
        const flank = near(Math.abs(cos), 0, 0.5);
        const front = 1 - 0.75 * near(Math.min(t, Math.PI * 2 - t), 0, 0.4);
        const slouch = ribbed ? near(share, 0.82, 0.12) * 1.7 : 0;
        const waist = long ? near(y, 1.06, 0.09) * 0.5 : near(share, 0.72, 0.2) * 0.9;
        const pit = near(y, 1.3, 0.09) * flank * 1.1;
        let fold = 0;
        if (!quilt) {
          fold = crumple(t, y, 0.055, 1.2, 1.3) * (waist + slouch) * 0.0085 * soft + crumple(t, y, 0.05, 5, 4.1) * pit * 0.009 * soft;
          fold *= front;
        }
        if (long) {
          const grow = smooth(1.02 - y, 0, 0.5);
          fold += (Math.abs(Math.sin(t * 4.5 + 0.9 * Math.sin(y * 5 + t * 2) + 0.5 * Math.sin(t * 3))) ** 0.8 - 0.6) * grow * (cut === "wrap" ? 0.034 : 0.02) * front;
        }
        const bulge = slouch * 0.007;
        const out = cross + fold + bulge;
        flat.t[i] = t;
        flat.rx[i] = rx + out;
        flat.rz[i] = rz + out;
        flat.share[i] = share;
        sheet.home[i * 3] = Math.sign(sin) * Math.abs(sin) ** 0.86 * (rx + out);
        sheet.home[i * 3 + 1] = y - (1 - Math.abs(sin)) * smooth(y, 1.44, 1.52) * (cos > 0 ? 0.03 : 0.004);
        sheet.home[i * 3 + 2] = Math.sign(cos) * Math.abs(cos) ** 0.92 * (rz + out) + 0.004;
        // Firm at the shoulders, loose at the hem and the open edges.
        const firm = lerp(0.62, 0.05 * weight, smooth(share, 0.1, 0.85));
        sheet.hold[i] = Math.max(cuff * 0.3, open && share > 0.4 && (c < edge || c > cols - edge) ? firm * 0.8 : firm);
        const rib = cuff > 0.5 ? (c % 2 ? 0.8 : 0.94) : 1;
        sheet.shade(i, quilt && y < 1.47 ? 0.74 + 0.26 * Math.abs(Math.sin(((1.47 - y) / (1.47 - hem)) * Math.PI * quilt)) ** 0.4 : rib * (1 + THREE.MathUtils.clamp(fold * 22, -0.3, 0.1)) * (1 - 0.22 * flank * smooth(y, 1.02, 1.3)));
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
    const [cols, rows] = SLEEVE;
    const soft = softness[this.spec.cloth];
    const creases = new Float32Array(cols * rows + cols + rows + 1);
    this.crease.push(creases);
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
        // Creases gather at the inside of the elbow and stack above the cuff.
        const inner = 0.5 + 0.5 * Math.cos(t);
        const amount = quilt || sleeve < 0.5 ? 0 : (0.1 + near(v, 0.5, 0.13) * (0.4 + inner) + near(v, 0.88, 0.1) * 0.9 + near(v, 0.12, 0.1) * 0.4) * (1 - cuff) * cap;
        const fold = crumple(t, y, 0.036, 1.1, side * 2.3 + 5) * amount * 0.0085 * soft;
        creases[i] = quilt || sleeve < 0.5 ? 0 : crumple(t, y, 0.03, 0.8, side + 9) * near(v, 0.5, 0.12) * inner * 0.012 * soft;
        const wide = radius + fold;
        sheet.home[i * 3] = side * 0.185 + Math.sin(t) * wide;
        // The cap leans in to meet the slope of the shoulder.
        sheet.home[i * 3 + 1] = y - Math.sin(t) * side * radius * 0.42 * (1 - smooth(v, 0.05, 0.3));
        sheet.home[i * 3 + 2] = Math.cos(t) * wide * 1.06;
        sheet.hold[i] = Math.max(cuff * 0.5, lerp(0.7, 0.16 * weight, smooth(v, 0.05, 0.6)));
        sheet.shade(i, cuff > 0.5 ? (c % 2 ? 0.8 : 0.94) : quilt && v > 0.1 ? 0.76 + 0.24 * Math.abs(Math.sin(v * Math.PI * quilt)) ** 0.4 : (1 + THREE.MathUtils.clamp(fold * 26, -0.3, 0.1)) * (1 - 0.24 * Math.max(0, -side * Math.sin(t))));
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
    while (r < this.torso.rows && this.torso.home[this.torso.id(this.torso.cols >> 2, r) * 3 + 1] > y) r++;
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
    const at = (r: number) => home[this.torso.id(this.torso.cols >> 2, r) * 3 + 1];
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
    const { cut, trim, tie } = this.spec;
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
      this.hood = this.fixed[this.fixed.length - 1].mesh;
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
          const c = ((width * s) / (Math.PI * 2 - edge * 2)) * this.torso.cols;
          return [side > 0 ? c : this.torso.cols - c, this.fine(y), 0.006 + Math.sin(s * Math.PI) * 0.009 + s * 0.006];
        }, (s) => (s > 0.9 ? 0.72 : 0.96));
      }
      this.foldedCollar(cloth, 0.05, 1.1);
    }
    if (collar === "shirt") this.foldedCollar(contrast, cut === "shirt" ? 0.036 : 0.06, cut === "shirt" ? 0.16 : 0.34);

    if (cut === "hoodie") this.pocket(cloth, 0, 1.06, 1.35, 0.15, 0.28);
    if (cut === "bomber" || cut === "puffer" || cut === "parka") {
      this.sew(hard, 2, 40, (s, t) => {
        const y = lerp(1.47, hem + 0.012, t);
        // On one front only, so it opens with it.
        return [s * this.torso.cols * 0.012, this.fine(y), 0.009 + (s === 0.5 ? 0.004 : 0)];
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
    if (cut === "shirt" && !tie) for (let k = 0; k < 5; k++) this.button(hard, 0, 1.43 - k * 0.085, 0.006);
    if (tie && cut === "shirt") {
      // Shirts worn under a suit carry the tie.
      const silk = makeFabric("satin", tie);
      this.materials.push(silk);
      const width = (t: number) => (t < 0.09 ? 0.3 - t * 1.2 : 0.17 + t * 0.2);
      this.sew(silk, 6, 30, (s, t) => { const y = lerp(1.487, 1.05, t); return [this.col((s - 0.5) * width(t), y), this.fine(y), 0.007 + Math.sin(s * Math.PI) * (t < 0.09 ? 0.016 : 0.005)]; });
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

  /** Finds where each armhole is now, compared with where it belongs. */
  private place() {
    for (const i of [0, 1] as const) {
      const side = i === 0 ? 1 : -1;
      const on = this.fit.on[i];
      const shift = this.shift[i].set(0, 0, 0);
      if (on >= 0.9995) continue;
      this.figure.matrix("spine", m2);
      const home = b.set(side * 0.185, SHOULDER, 0).applyMatrix4(m2);
      this.takeArm(side);
      this.along(side, SHOULDER - (1 - on) * (REACH + 0.02), 0, 0, a);
      const free = p.copy(this.fit.free[i]).applyMatrix4(m2);
      shift.copy(free.lerp(a, this.fit.held[i])).sub(home);
    }
  }

  private takeArm(side: 1 | -1) {
    this.figure.matrix(side > 0 ? "armL" : "armR", upper);
    this.figure.matrix(side > 0 ? "foreL" : "foreR", fore);
  }

  /** A point on the arm at a standing height; past the fingertips the cloth just hangs. */
  private along(side: 1 | -1, y: number, x: number, z: number, out: THREE.Vector3) {
    const past = Math.max(0, TIP - y);
    const level = Math.max(TIP, y);
    const limp = 1 - 0.55 * smooth(past, 0, 0.12);
    const px = side * 0.185 + x;
    const pz = z * limp;
    const elbow = smooth(1.2 - level, 0, 0.1);
    out.set(px, level, pz).applyMatrix4(upper);
    if (elbow > 0) {
      q.set(px, level, pz).applyMatrix4(fore);
      out.lerp(q, elbow);
      if (past > 0) {
        const e = fore.elements;
        const turn = 0.07 * (1 - Math.exp(-past / 0.07));
        out.x -= e[4] * turn;
        out.y -= e[5] * turn + (past - turn);
        out.z -= e[6] * turn;
      }
    }
    return out;
  }

  /** Where every point of the cloth should be for the current pose. */
  private aim() {
    this.place();
    const { on, open, offset, tug } = this.fit;
    const shrink = 1 - this.tucked * 0.1;
    for (const sheet of this.sheets) {
      const sleeve = this.sleeves.find((s) => s.sheet === sheet);
      if (sleeve) {
        const i = sleeve.side > 0 ? 0 : 1;
        if (on[i] < 0.9995) {
          this.aimSliding(sheet, sleeve.side, on[i], i);
          continue;
        }
      }
      sheet.goal.fill(0);
      const flat = sleeve ? null : this.flat!;
      const parted = flat && (open[0] > 0.001 || open[1] > 0.001);
      const zip = this.spec.cut === "bomber" || this.spec.cut === "puffer" || this.spec.cut === "parka" || this.spec.cut === "biker";
      const creases = sleeve ? this.crease[sleeve.side > 0 ? 0 : 1] : null;
      const bend = sleeve ? Math.min(1.5, this.figure.bend(sleeve.side)) : 0;
      const centre = sleeve ? sleeve.side * 0.185 : 0;
      const { home, local } = sheet;
      for (let i = 0, k = 0; i < sheet.count; i++, k += 3) {
        let x = home[k];
        let y = home[k + 1];
        let z = home[k + 2];
        if (parted) {
          const t = flat.t[i];
          const left = t < Math.PI;
          const share = flat.share[i];
          const order = zip ? 1 - share : share;
          const apart = left ? open[0] : open[1];
          // The two fronts come together first, then the zip or buttons close what is left.
          const o = (apart > 0.18 ? apart : THREE.MathUtils.clamp((apart / 0.18) * 2 - 1 + order, 0, 1) * 0.18) * (zip ? 0.8 : 0.25 + 0.75 * smooth(share, 0, 0.3));
          if (o > 0) {
            const turn = 1 - 0.5 * o;
            const s = left ? Math.PI - (Math.PI - t) * turn : Math.PI + (t - Math.PI) * turn;
            const sin = Math.sin(s);
            const cos = Math.cos(s);
            // The loose front swings out as it falls open.
            const away = o * 0.05 * smooth(Math.abs(s - Math.PI), 0.8, 1.6);
            x = Math.sign(sin) * Math.abs(sin) ** 0.86 * (flat.rx[i] + away);
            z = Math.sign(cos) * Math.abs(cos) ** 0.92 * (flat.rz[i] + away) + 0.004;
          }
        }
        if (flat && tug) y -= tug * 0.028 * smooth(flat.share[i], 0.1, 1);
        if (creases && creases[i]) {
          const rx = x - centre;
          const d = Math.hypot(rx, z) || 1;
          const more = (creases[i] * bend) / d;
          x += rx * more;
          z += z * more;
        }
        local[k] = centre + (x - centre) * shrink;
        local[k + 1] = y;
        local[k + 2] = z * shrink;
      }
      for (const [joint, weight] of sheet.joints) {
        const e = this.figure.matrix(joint, m).elements;
        for (let i = 0, k = 0; i < sheet.count; i++, k += 3) {
          const w = weight[i];
          if (w < 0.001) continue;
          const x = local[k];
          const y = local[k + 1];
          const z = local[k + 2];
          sheet.goal[k] += (e[0] * x + e[4] * y + e[8] * z + e[12]) * w;
          sheet.goal[k + 1] += (e[1] * x + e[5] * y + e[9] * z + e[13]) * w;
          sheet.goal[k + 2] += (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
        }
      }
      const [l, r] = this.shift;
      const moved = !sleeve && (l.lengthSq() > 0 || r.lengthSq() > 0);
      for (let i = 0, k = 0; i < sheet.count; i++, k += 3) {
        const w = moved ? smooth(home[k], -0.19, 0.19) : 0;
        sheet.goal[k] += offset.x + (moved ? r.x + (l.x - r.x) * w : 0);
        sheet.goal[k + 1] += offset.y + (moved ? r.y + (l.y - r.y) * w : 0);
        sheet.goal[k + 2] += offset.z + (moved ? r.z + (l.z - r.z) * w : 0);
      }
    }
  }

  /** A sleeve on its way up an arm. */
  private aimSliding(sheet: Sheet, side: 1 | -1, on: number, i: 0 | 1) {
    const { home, goal } = sheet;
    const { offset } = this.fit;
    const slide = (1 - on) * (REACH + 0.02);
    const held = this.fit.held[i];
    const settled = smooth(on, 0.82, 1);
    const socket = sheet.joints[0][1];
    this.takeArm(side);
    this.figure.matrix("spine", m2);
    const spine = m2.elements;
    const free = b.copy(this.fit.free[i]).applyMatrix4(m2);
    const yaw = this.figure.root.rotation.y;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    for (let j = 0, k = 0; j < sheet.count; j++, k += 3) {
      const x = home[k] - side * 0.185;
      const y = home[k + 1];
      const z = home[k + 2];
      this.along(side, y - slide, x, z, a);
      if (settled > 0 && socket[j] > 0) {
        const w = socket[j] * settled;
        a.x += (spine[0] * home[k] + spine[4] * y + spine[8] * z + spine[12] - a.x) * w;
        a.y += (spine[1] * home[k] + spine[5] * y + spine[9] * z + spine[13] - a.y) * w;
        a.z += (spine[2] * home[k] + spine[6] * y + spine[10] * z + spine[14] - a.z) * w;
      }
      if (held < 1) {
        const hx = x * 0.9;
        const hz = z * 0.5;
        a.x += (free.x + hx * cos + hz * sin - a.x) * (1 - held);
        a.y += (free.y + (y - SHOULDER) - a.y) * (1 - held);
        a.z += (free.z - hx * sin + hz * cos - a.z) * (1 - held);
      }
      goal[k] = a.x + offset.x;
      goal[k + 1] = a.y + offset.y;
      goal[k + 2] = a.z + offset.z;
    }
  }

  /** A short sleeve disappears inside the long one that goes over it. */
  under(top: Fit | null) {
    this.sleeves.forEach(({ mesh, sheet }, i) => {
      const hidden = !!top && top.on[i] >= 0.9;
      mesh.visible = !hidden || this.long;
      // Of a long one, only the cuff is left to see.
      const row = sheet.cols * 6;
      sheet.geometry.setDrawRange(hidden && this.long ? Math.round(sheet.rows * 0.9) * row : 0, Infinity);
    });
  }

  get worn() {
    return Math.min(this.fit.on[0], this.fit.on[1]);
  }

  /** Remembers how it is being worn, before it comes off. */
  mark() {
    this.start = { on: [...this.fit.on], open: [...this.fit.open], offset: this.fit.offset.clone() };
  }

  /** Middle of the collar, for a hanger. */
  neck(out: THREE.Vector3) {
    const { at, cols } = this.torso;
    const k = (cols >> 1) * 3;
    return out.set(at[k], at[k + 1], at[k + 2]);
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
    if (this.covered) return this.settle();
    const moving = this.worn < 0.999 || this.fit.offset.lengthSq() > 1e-5;
    // Held firmly while it goes on, then let loose.
    this.slack = moving ? 0 : Math.min(1, this.slack + dt * 1.6);
    const grip = 0.3 * (1 - this.slack);
    this.aim();
    if (this.hood) {
      // Pushed up as the head comes through, then flops back.
      const goal = this.overhead && this.worn < 0.97 ? 1 : 0;
      this.hoodSpeed += ((goal - this.hoodUp) * 120 - this.hoodSpeed * 9) * dt;
      this.hoodUp += this.hoodSpeed * dt;
    }
    const gravity = 4.6 * dt * dt;
    const limbs = [...this.figure.limbs.filter((limb) => !this.tucked || limb.from === "spine"), ...(moving ? [this.figure.skull] : [])].map((limb) => {
      this.figure.matrix(limb.from, m);
      a.set(...limb.start).applyMatrix4(m);
      b.set(...limb.to).applyMatrix4(m);
      const radius = limb.radius + (this.tucked ? -0.004 : 0.008);
      return [a.x, a.y, a.z, b.x - a.x, b.y - a.y, b.z - a.z, radius, a.distanceToSquared(b), Math.min(a.y, b.y) - radius, Math.max(a.y, b.y) + radius];
    });
    for (const sheet of this.sheets) {
      const { at, was, goal, hold } = sheet;
      const sleeve = sheet !== this.torso;
      const keep = 0.945 - grip * 0.7;
      const reach = sleeve ? 0.045 : this.tucked ? 0.03 : this.shape.hem > 0.78 ? 0.07 : 0.2;
      for (let i = 0; i < sheet.count; i++) {
        const h = 1 - (1 - Math.max(grip, hold[i])) ** (dt * 75);
        for (let k = i * 3; k < i * 3 + 3; k++) {
          const now = at[k];
          at[k] += (now - was[k]) * keep + (goal[k] - now) * h;
          was[k] = now;
        }
        at[i * 3 + 1] -= gravity * (1 - hold[i]);
      }
      // Neighbours keep the distance they have on the goal, which is what makes folds rather than stretch.
      const first = Math.round(sheet.rows * (sleeve ? 0.11 : 0.13));
      for (let pass = 0; pass < (fine ? 3 : 2); pass++) {
        for (let r = first; r <= sheet.rows; r++) {
          for (let c = 0; c <= sheet.cols; c++) {
            const i = sheet.id(c, r) * 3;
            if (c < sheet.cols) this.tie(at, was, goal, i, i + 3, 0.5, 0.5);
            this.tie(at, was, goal, sheet.id(c, r - 1) * 3, i, 0.25, 0.75);
          }
        }
      }
      if (!sleeve) {
        for (const [ax, ay, az, dx, dy, dz, radius, length, low, high] of limbs) {
          for (let i = 0; i < at.length; i += 3) {
            const y = at[i + 1];
            if (y < low || y > high) continue;
            const px = at[i] - ax;
            const py = y - ay;
            const pz = at[i + 2] - az;
            const t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / length));
            const ex = px - dx * t;
            const ey = py - dy * t;
            const ez = pz - dz * t;
            const d2 = ex * ex + ey * ey + ez * ez;
            if (d2 >= radius * radius || d2 < 1e-9) continue;
            const push = radius / Math.sqrt(d2) - 1;
            at[i] += ex * push;
            at[i + 1] += ey * push;
            at[i + 2] += ez * push;
          }
        }
      }
      // Cloth can only stray so far from the body before a seam stops it.
      for (let i = 0, k = 0; i < sheet.count; i++, k += 3) {
        const x = at[k] - goal[k];
        const y = at[k + 1] - goal[k + 1];
        const z = at[k + 2] - goal[k + 2];
        const d = Math.sqrt(x * x + y * y + z * z);
        const far = reach * (1 - hold[i]) + (moving ? 0.05 : 0);
        if (d <= far) continue;
        const back = far / d;
        at[k] = goal[k] + x * back;
        at[k + 1] = goal[k + 1] + y * back;
        at[k + 2] = goal[k + 2] + z * back;
      }
      // A done-up zip holds the two fronts together all the way down.
      const zipped = !sleeve && !moving && (this.spec.cut === "bomber" || this.spec.cut === "puffer" || this.spec.cut === "parka" || this.spec.cut === "trucker");
      if (sheet.closed || zipped) {
        for (let r = zipped ? Math.round(sheet.rows * 0.12) : 0; r <= sheet.rows; r++) {
          const i = sheet.id(0, r) * 3;
          const j = sheet.id(sheet.cols, r) * 3;
          for (let k = 0; k < 3; k++) at[i + k] = at[j + k] = (at[i + k] + at[j + k]) / 2;
        }
      }
    }
  }

  private tie(at: Float32Array, was: Float32Array, goal: Float32Array, i: number, j: number, wi: number, wj: number) {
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
    // Most of the correction is absorbed as friction in the weave instead of coming back as speed.
    const f = k * 0.8;
    was[i] += x * f * wi; was[i + 1] += y * f * wi; was[i + 2] += z * f * wi;
    was[j] -= x * f * wj; was[j + 1] -= y * f * wj; was[j + 2] -= z * f * wj;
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
      smoothNormals(patch.geometry);
    }
    for (const pin of this.pins) {
      const [at, normal] = buffers(pin.sheet);
      this.spot(pin.sheet, pin.c, pin.r, at, normal, pin.lift, p);
      pin.mesh.position.copy(p);
      pin.mesh.lookAt(p.add(q));
    }
    // Collars sit on the neck, or wherever the neck of the garment has got to, and stretch over a head.
    const shift = p.copy(this.shift[0]).add(this.shift[1]).multiplyScalar(0.5).add(this.fit.offset);
    const head = this.figure.bones.head.matrixWorld.elements[13] + 0.15;
    for (const { mesh, joint } of this.fixed) {
      this.figure.matrix(joint, mesh.matrix);
      const e = mesh.matrix.elements;
      e[12] += shift.x;
      e[13] += shift.y;
      e[14] += shift.z;
      const gap = NECK * e[5] + e[13] - head;
      const stretch = this.worn < 0.999 && this.overhead ? 1 + 0.5 * Math.exp(-((gap / 0.14) ** 2)) : 1;
      if (stretch > 1.001) mesh.matrix.scale(a.set(stretch, 1, stretch));
      if (mesh === this.hood && Math.abs(this.hoodUp) > 0.001) {
        mesh.matrix.multiply(m.makeTranslation(0, NECK, -0.02)).multiply(m.makeRotationX(this.hoodUp * 0.75)).multiply(m.makeTranslation(0, -NECK, 0.02));
      }
      mesh.matrixWorldNeedsUpdate = true;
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
  readonly material: THREE.MeshPhysicalMaterial;

  constructor(private figure: Figure) {
    this.material = figure.hips;
    for (const side of [1, -1] as const) {
      const [cols, rows] = fine ? [32, 72] : [20, 48];
      const sheet = new Sheet(cols, rows, true, 1, 3);
      for (let r = 0; r <= rows; r++) {
        const v = r / rows;
        const y = lerp(1.06, 0.085, v);
        const hip = smooth(y, 0.8, 0.9);
        // Above the crotch each leg opens into half of the waist.
        const [bx, bz] = bodyAt(Math.max(y, 0.92));
        const leg = lerp(0.062, 0.1, smooth(y, 0.1, 0.85));
        
        for (let c = 0; c <= cols; c++) {
          const t = (c / cols) * Math.PI * 2;
          const i = sheet.id(c, r);
          const sin = Math.sin(t);
          const behind = 0.5 - 0.5 * Math.cos(t);
          const stack = crumple(t, y, 0.045, 1.4, side + 3) * (0.07 + near(y, 0.5, 0.08) * (0.5 + behind) + near(y, 0.15, 0.09) * 1.3 + near(y, 0.86, 0.08) * 0.9) * 0.009;
          const x = side * 0.097 + sin * (leg + stack);
          const wx = side * bx * 0.5 + sin * (bx * 0.5 + 0.016);
          sheet.home[i * 3] = lerp(x, wx, hip);
          sheet.home[i * 3 + 1] = y;
          sheet.home[i * 3 + 2] = lerp(Math.cos(t) * (leg * 1.08 + stack), Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** 0.5 * (bz + 0.012) * Math.sqrt(Math.max(0.05, 1 - ((wx / (bx + 0.022)) ** 2) * 0.86)), hip) - 0.002;
          sheet.shade(i, v > 0.985 || (Math.abs(c - cols / 4) < 0.6 && side > 0) ? 0.86 : (1 + THREE.MathUtils.clamp(stack * 24, -0.26, 0.08)) * (1 - 0.3 * Math.max(0, -side * sin) * smooth(y, 0.3, 0.8)));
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
  }
}
