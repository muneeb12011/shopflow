import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/** A product that does what it does in real life. Everything is worked out from the time, so any moment can be shown. */
export interface Act {
  root: THREE.Group;
  /** Middle height, how much room it needs, and where it is seen from. */
  view: { y: number; r: number; pitch?: number; yaw?: number };
  /** Seconds before it starts over. */
  length: number;
  /** A good moment to hold when nothing should move. */
  rest: number;
  play: (t: number) => void;
}

export type V3 = [number, number, number];

export const ramp = (t: number, a: number, b: number) => THREE.MathUtils.smootherstep(t, a, b);
export const lerp = THREE.MathUtils.lerp;
export const clamp = THREE.MathUtils.clamp;
/** Up and back down again. */
export const bump = (t: number, a: number, b: number) => (t <= a || t >= b ? 0 : Math.sin(((t - a) / (b - a)) * Math.PI) ** 2);
/** There from `a` to `b`, with soft ends. */
export const during = (t: number, a: number, b: number, soft = 0.5) => ramp(t, a, a + soft) * (1 - ramp(t, b - soft, b));
/** Arrives with a little overshoot. */
export const pop = (t: number, a: number, d = 0.8) => {
  const u = clamp((t - a) / d, 0, 1);
  return u === 0 ? 0 : 1 - Math.exp(-5.5 * u) * Math.cos(10 * u) * (1 - u);
};
/** Height of something let go from `h`, landing with a bounce. */
export const fall = (t: number, a: number, d: number, h: number) => {
  const u = clamp((t - a) / d, 0, 1);
  if (u < 0.6) return h * (1 - (u / 0.6) ** 2);
  const v = (u - 0.6) / 0.4;
  return h * 0.09 * 4 * v * (1 - v) * (1 - v * 0.4);
};
/** How flat it is pressed as it lands, 0 to 1. */
export const press = (t: number, landed: number, d = 0.5) => (t < landed ? 0 : Math.exp((-(t - landed) / d) * 4) * Math.cos(((t - landed) / d) * 9));
/** The same "random" number every time. */
export const seed = (i: number) => {
  const v = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

type Finish = THREE.MeshPhysicalMaterialParameters;
export const paint = (color: THREE.ColorRepresentation, more: Finish = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.45, ...more });
export const metal = (color: THREE.ColorRepresentation = "#dfe3e8", roughness = 0.2) => paint(color, { metalness: 1, roughness });
export const velvet = (color: THREE.ColorRepresentation) =>
  paint(color, { roughness: 0.95, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color(color).lerp(new THREE.Color("#ffffff"), 0.35), bumpMap: cloth(), bumpScale: 0.5 });
export const fabric = (color: THREE.ColorRepresentation) => paint(color, { roughness: 1, sheen: 0.4, bumpMap: cloth(), bumpScale: 0.8 });
export const glass = (color: THREE.ColorRepresentation = "#ffffff", more: Finish = {}) =>
  paint(color, { roughness: 0.03, transmission: 1, thickness: 0.12, ior: 1.45, envMapIntensity: 1.6, ...more });

export function draw(w: number, h: number, sketch: (ctx: CanvasRenderingContext2D) => void, color = true) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  sketch(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function cloth() {
  const texture = draw(128, 128, (ctx) => {
    const image = ctx.createImageData(128, 128);
    for (let i = 0; i < image.data.length; i += 4) {
      const v = 110 + Math.random() * 90;
      image.data.set([v, v, v, 255], i);
    }
    ctx.putImageData(image, 0, 0);
  }, false);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  return texture;
}

/** Long grain with a few rings in it. */
export function wood(color: string, dark: string, repeat: [number, number] = [1, 1]) {
  const texture = draw(512, 256, (ctx) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = dark;
    for (let i = 0; i < 90; i++) {
      ctx.globalAlpha = 0.05 + seed(i) * 0.16;
      ctx.lineWidth = 0.6 + seed(i + 50) * 2.4;
      const y = seed(i + 100) * 256;
      const sway = 4 + seed(i + 9) * 9;
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 16) ctx.lineTo(x, y + Math.sin((x / 512) * Math.PI * 2 + seed(i + 3) * 6) * sway);
      ctx.stroke();
    }
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(...repeat);
  return paint("#ffffff", { map: texture, roughness: 0.55, clearcoat: 0.15, clearcoatRoughness: 0.5 });
}

/** A printed label. Lines are [text, size, y], all as shares of the height. */
export function label(w: number, h: number, paper: string, ink: string, lines: [string, number, number][], border = false) {
  const H = 512;
  const W = Math.round((H * w) / h);
  const map = draw(W, H, (ctx) => {
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = ctx.strokeStyle = ink;
    ctx.textAlign = "center";
    ctx.lineWidth = 5;
    if (border) ctx.strokeRect(16, 16, W - 32, H - 32);
    for (const [text, size, y] of lines) {
      ctx.font = `600 ${size * H}px Georgia, serif`;
      ctx.fillText(text, W / 2, y * H, W * 0.84);
    }
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), paint("#ffffff", { map, roughness: 0.6 }));
}

export const box = (w: number, h: number, d: number, r = 0.02, detail = 4) => new RoundedBoxGeometry(w, h, d, detail, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
export const turned = (profile: [r: number, y: number][], segments = 56) => new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), segments);
export const rod = (r: number, h: number, r2 = r, sides = 32) => new THREE.CylinderGeometry(r2, r, h, sides);
export const pipe = (points: V3[], r: number, steps = 48, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed), steps, r, 12, closed);

export function put<T extends THREE.Material | THREE.Material[]>(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: T, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...at);
  mesh.rotation.set(...turn);
  parent.add(mesh);
  return mesh;
}

export function group(parent: THREE.Object3D, at: V3 = [0, 0, 0]) {
  const g = new THREE.Group();
  g.position.set(...at);
  parent.add(g);
  return g;
}

/** A strip with thickness whose length follows a line in the y-z plane, or any plane it is turned to. */
export class Strip {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  constructor(private width: number, private thick: number, private steps: number, material: THREE.Material, private shape: (s: number) => number = () => 1) {
    const geometry = new THREE.BufferGeometry();
    const index: number[] = [];
    const uv: number[] = [];
    for (let i = 0; i <= steps; i++) {
      for (let k = 0; k < 8; k++) uv.push([0, 1, 1, 1, 1, 0, 0, 0][k], i / steps);
      // Each side has its own pair of points, so the edges stay crisp.
      if (i < steps) for (let k = 0; k < 8; k += 2) index.push(i * 8 + k, i * 8 + k + 1, i * 8 + k + 8, i * 8 + k + 1, i * 8 + k + 9, i * 8 + k + 8);
    }
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array((steps + 1) * 24), 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
  }
  /** `path` gives [y, z] for each share of the length. */
  bend(path: (s: number) => [number, number]) {
    const at = this.mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i <= this.steps; i++) {
      const s = i / this.steps;
      const [y, z] = path(s);
      const [y0, z0] = path(Math.max(0, s - 0.004));
      const [y1, z1] = path(Math.min(1, s + 0.004));
      const l = Math.hypot(y1 - y0, z1 - z0) || 1;
      const ny = ((z0 - z1) / l) * (this.thick / 2);
      const nz = ((y1 - y0) / l) * (this.thick / 2);
      const w = (this.width / 2) * this.shape(s);
      const k = i * 8;
      at.setXYZ(k, -w, y + ny, z + nz);
      at.setXYZ(k + 1, w, y + ny, z + nz);
      at.setXYZ(k + 2, w, y + ny, z + nz);
      at.setXYZ(k + 3, w, y - ny, z - nz);
      at.setXYZ(k + 4, w, y - ny, z - nz);
      at.setXYZ(k + 5, -w, y - ny, z - nz);
      at.setXYZ(k + 6, -w, y - ny, z - nz);
      at.setXYZ(k + 7, -w, y + ny, z + nz);
    }
    at.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}

/** Pixels per unit at distance 1, kept up to date by the stage. */
export const lens = { value: 1000 };

/** Soft round specks: mist, steam, smoke, dust, sparks. */
export class Specks {
  readonly points: THREE.Points;
  private at: THREE.BufferAttribute;
  private look: THREE.BufferAttribute;
  constructor(readonly count: number, color: THREE.ColorRepresentation, glow = false) {
    const geometry = new THREE.BufferGeometry();
    this.at = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    this.look = new THREE.BufferAttribute(new Float32Array(count * 2), 2);
    geometry.setAttribute("position", this.at);
    geometry.setAttribute("look", this.look);
    this.points = new THREE.Points(geometry, new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { tint: { value: new THREE.Color(color) }, lens },
      vertexShader: "attribute vec2 look; varying float a; uniform float lens; void main(){ a = look.y; vec4 p = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * p; gl_PointSize = a > .001 ? look.x * lens / -p.z : 0.; }",
      fragmentShader: "uniform vec3 tint; varying float a; void main(){ float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard; gl_FragColor = vec4(tint, a * pow(1. - d, 1.6)); \n#include <colorspace_fragment>\n }",
    }));
    this.points.frustumCulled = false;
  }
  set(i: number, x: number, y: number, z: number, size: number, alpha: number) {
    this.at.setXYZ(i, x, y, z);
    this.look.setXY(i, size, Math.max(0, alpha));
  }
  done() {
    this.at.needsUpdate = this.look.needsUpdate = true;
  }
}

const dummy = new THREE.Object3D();
/** Many copies of one shape. */
export class Crowd {
  readonly mesh: THREE.InstancedMesh;
  constructor(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, count: number, color?: (i: number) => THREE.ColorRepresentation) {
    this.mesh = new THREE.InstancedMesh(geometry, material, count);
    this.mesh.frustumCulled = false;
    if (color) for (let i = 0; i < count; i++) this.mesh.setColorAt(i, new THREE.Color(color(i)));
    parent.add(this.mesh);
  }
  set(i: number, at: V3, size: number | V3 = 1, turn: V3 = [0, 0, 0]) {
    dummy.position.set(...at);
    dummy.rotation.set(...turn);
    if (typeof size === "number") dummy.scale.setScalar(Math.max(1e-5, size));
    else dummy.scale.set(...(size.map((v) => Math.max(1e-5, v)) as V3));
    dummy.updateMatrix();
    this.mesh.setMatrixAt(i, dummy.matrix);
  }
  done() {
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** A moving picture for screens: hills, a sun and a drifting sky, never the same twice. */
export function film(mood: "dawn" | "aurora", aspect: number) {
  const uniforms = { time: { value: 0 }, on: { value: 0 }, aspect: { value: aspect } };
  const sky = mood === "dawn"
    ? "mix(vec3(1.,.45,.2), vec3(.16,.2,.62), smoothstep(.1,1.,p.y + .12*sin(time*.2)))"
    : "mix(vec3(.1,.02,.35), vec3(.02,.03,.12), p.y) + vec3(.2,.9,.75)*pow(max(0.,1.-abs(p.y-.62-.14*sin(p.x*3.+time*.5)-.05*sin(p.x*9.-time*.8))*4.),2.5)*(.5+.5*sin(p.x*22.+time)) + vec3(.8,.15,.7)*pow(max(0.,1.-abs(p.y-.75-.1*sin(p.x*4.-time*.4))*4.),3.)";
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
    fragmentShader: `varying vec2 u; uniform float time, on, aspect;
      float hill(float x, float s){ return .5*sin(x*1.7+s)+.3*sin(x*3.9+s*2.3)+.14*sin(x*9.1+s*4.1); }
      void main(){
        vec2 p = u; float open = smoothstep(0.,.5,on)*.5; float wide = smoothstep(.0,.25,on)*.5;
        vec3 c = ${sky};
        vec2 sun = vec2(.62+.05*sin(time*.13), .42+.1*sin(time*.21)); float d = length((p-sun)*vec2(aspect,1.));
        ${mood === "dawn" ? "c += vec3(1.,.7,.35)*(smoothstep(.13,.12,d)+.35*exp(-d*4.));" : "c += vec3(.9,.95,1.)*smoothstep(.055,.05,d);"}
        for (int i=0;i<4;i++){ float f=float(i); float h=.36-.085*f+.07*hill(p.x*aspect*(1.+f*.35)+time*(.05+.07*f),f*3.7);
          vec3 tone = ${mood === "dawn" ? "mix(vec3(.62,.22,.4), vec3(.07,.05,.17), f/3.)" : "mix(vec3(.1,.12,.36), vec3(.01,.01,.06), f/3.)"};
          c = mix(c, tone, smoothstep(h+.004,h-.004,p.y)); }
        float lit = step(abs(p.y-.5), max(open,.006)) * step(abs(p.x-.5), wide) * step(.001,on);
        c = mix(vec3(1.), c, smoothstep(.4,1.,on));
        gl_FragColor = vec4(mix(vec3(.004,.004,.008), c, lit), 1.);
        #include <colorspace_fragment>
      }`,
  });
  return { material, uniforms };
}
