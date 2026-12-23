import * as THREE from "three";
import { gesture, routineFor, type Kind } from "./dressing";
import { Figure, poses, type Hands, type Pose } from "./figure";
import { Garment, Trousers } from "./garment";
import type { Wearable } from "./wardrobe";

export type Move = "strut" | "spin" | "jump" | "pose";
const STEP = 1 / 60;
const small = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
const smoother = (t: number) => THREE.MathUtils.smootherstep(t, 0, 1);

interface Change {
  garment: Garment;
  /** Seconds since it began. */
  t: number;
  kind: Kind;
  layer: "base" | "top";
}

/** Big soft lamps round the figure, seen only as light and reflections. */
function studio() {
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.MeshBasicMaterial({ color: "#6f6a68", side: THREE.BackSide })));
  const lamp = (w: number, h: number, x: number, y: number, z: number, power: number, color = "#ffffff") => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  lamp(5, 6, -6, 3, 4, 7, "#fff3e4");
  lamp(1.4, 7, 6, 1.5, 2, 5, "#e8efff");
  lamp(6, 3, 0, 7, -1, 5);
  lamp(2, 6, 4, 2, -6, 8, "#eef3ff");
  lamp(2, 6, -5, 2, -5, 4);
  return room;
}

/** A wooden hanger that brings each jacket in and leaves without it. */
function makeHanger() {
  const group = new THREE.Group();
  const wood = new THREE.MeshPhysicalMaterial({ color: "#b98a5a", roughness: 0.45, clearcoat: 0.5 });
  const steel = new THREE.MeshPhysicalMaterial({ color: "#dfe3e8", roughness: 0.2, metalness: 1 });
  const arms = new THREE.CatmullRomCurve3([[-0.2, -0.075, 0.015], [-0.1, -0.02, 0], [0, 0.012, 0], [0.1, -0.02, 0], [0.2, -0.075, 0.015]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const hook = new THREE.CatmullRomCurve3([[0, 0, 0], [0, 0.09, 0], [0.03, 0.12, 0], [0.03, 0.165, 0], [-0.01, 0.18, 0], [-0.035, 0.155, 0]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  group.add(new THREE.Mesh(new THREE.TubeGeometry(arms, 40, 0.012, 10), wood), new THREE.Mesh(new THREE.TubeGeometry(hook, 40, 0.0035, 8), steel));
  group.traverse((o) => (o.castShadow = true));
  group.visible = false;
  return group;
}

function release(root: THREE.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    (o.material as THREE.Material).dispose();
  });
}

/** The room, the figure and whatever it is wearing. Knows nothing about React. */
export class Stage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(26, 1, 0.1, 40);
  private figure = new Figure();
  private trousers = new Trousers(this.figure);
  private legs = new THREE.Color("#20222a");
  private base: Garment | null = null;
  private top: Garment | null = null;
  private waiting = new Set<Garment>();
  private hanger = makeHanger();
  private ground = new THREE.Group();
  /** Seconds since the last piece went on, for what the hands do next. */
  private since = 99;
  private near = 0;
  private changes: Change[] = [];
  private queue: Omit<Change, "t">[] = [];
  private key = new THREE.DirectionalLight("#fff1e0", 2.3);
  private environment: THREE.Texture;
  private frame = 0;
  private running = false;
  private last = 0;
  private owed = 0;
  private odd = false;
  private pace = STEP;
  private time = 0;
  private move: { kind: Move; t: number } | null = null;
  private turn = 0;
  private turning = 0;
  private held = false;
  private sized = false;
  private blot: THREE.Texture;
  private watch: IntersectionObserver;
  private resizer: ResizeObserver;

  constructor(private host: HTMLElement, private still: boolean) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.75));
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 0.95;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.cssText = "display:block;width:100%;height:100%";
    host.append(this.renderer.domElement);

    const room = studio();
    const generator = new THREE.PMREMGenerator(this.renderer);
    this.environment = generator.fromScene(room, 0.03).texture;
    release(room);
    generator.dispose();
    this.scene.environment = this.environment;
    this.scene.environmentIntensity = 0.55;
    this.key.position.set(-1.8, 4.6, 2.8);
    this.key.castShadow = true;
    this.key.shadow.mapSize.setScalar(small ? 1024 : 2048);
    this.key.shadow.radius = 5;
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.012;
    Object.assign(this.key.shadow.camera, { left: -1.4, right: 1.4, top: 2.1, bottom: -1.4, near: 1, far: 9 });
    this.key.target.position.set(0, 0.9, 0);
    const rim = new THREE.DirectionalLight("#dfe8ff", 1.7);
    rim.position.set(2.6, 2.4, -2.6);
    const fill = new THREE.DirectionalLight("#ffffff", 0.35);
    fill.position.set(0.8, -0.4, 3);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(4, 40), new THREE.ShadowMaterial({ opacity: 0.28 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(this.key, this.key.target, rim, fill, floor, this.figure.root, this.trousers.group, this.hanger, this.ground);
    // Soft darkness right under the shoes.
    const blot = document.createElement("canvas");
    blot.width = blot.height = 128;
    const ink = blot.getContext("2d")!;
    const fade = ink.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, "rgba(0,0,0,.55)");
    fade.addColorStop(0.5, "rgba(0,0,0,.2)");
    fade.addColorStop(1, "rgba(0,0,0,0)");
    ink.fillStyle = fade;
    ink.fillRect(0, 0, 128, 128);
    this.blot = new THREE.CanvasTexture(blot);
    for (const side of [1, -1]) {
      const spot = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.46), new THREE.MeshBasicMaterial({ map: this.blot, transparent: true, depthWrite: false }));
      spot.rotation.x = -Math.PI / 2;
      spot.position.set(side * 0.11, 0.003, 0.03);
      this.ground.add(spot);
    }
    this.figure.snap(poses.rest);

    this.resizer = new ResizeObserver(() => this.resize());
    this.resizer.observe(host);
    this.resize();
    this.watch = new IntersectionObserver(([entry]) => (entry.isIntersecting ? this.start() : this.stop()));
    this.watch.observe(host);
  }

  private make(spec: ConstructorParameters<typeof Garment>[0]) {
    const garment = new Garment(spec, this.figure);
    this.scene.add(garment.group);
    // Graphics code for a new fabric is prepared in the background, so nothing freezes when it appears.
    if (!this.still) {
      this.waiting.add(garment);
      const ready = () => this.waiting.delete(garment);
      this.renderer.compileAsync(garment.group, this.camera, this.scene).then(ready, ready);
    }
    garment.group.visible = false;
    return garment;
  }

  /** Changes into a new outfit: off with the old, then each layer in turn. */
  wear(look: Wearable) {
    this.legs.set(look.legs);
    this.move = null;
    // Whatever was waiting never arrives; whatever was half on comes off.
    for (const { garment, kind } of this.queue) if (kind === "on") garment.dispose();
    this.queue = [];
    for (const change of this.changes) if (change.kind === "on") this[change.layer] = change.garment;
    this.changes = this.changes.filter((c) => c.kind === "off");

    const spec = look.under ? { cut: look.tie ? ("shirt" as const) : ("base" as const), cloth: look.tie ? ("suiting" as const) : ("jersey" as const), color: look.under, trim: look.under, tie: look.tie } : null;
    const same = this.base && spec && this.base.spec.color === spec.color && this.base.spec.tie === spec.tie && this.base.worn > 0.99;
    if (this.top) this.queue.push({ garment: this.top, kind: "off", layer: "top" });
    if (this.base && !same) {
      if (this.base.fit.tie > 0) this.queue.push({ garment: this.base, kind: "untie", layer: "base" });
      this.queue.push({ garment: this.base, kind: "off", layer: "base" });
    }
    if (same && this.base && this.base.spec.tie) this.base.fit.tie = 3;
    if (spec && !same) {
      const under = this.make(spec);
      under.tucked = 1;
      this.queue.push({ garment: under, kind: "on", layer: "base" });
      if (spec.tie) this.queue.push({ garment: under, kind: "tie", layer: "base" });
    }
    this.queue.push({ garment: this.make(look), kind: "on", layer: "top" });

    if (!this.still) return;
    for (const { garment, kind, layer } of this.queue) {
      if (kind === "off") {
        garment.dispose();
        this[layer] = null;
      } else if (kind === "on") this[layer] = garment;
      else garment.fit.tie = kind === "tie" ? 3 : 0;
    }
    this.queue = [];
    this.trousers.material.color.copy(this.legs);
    this.figure.root.updateMatrixWorld(true);
    this.cover();
    for (const garment of this.dressed()) {
      garment.group.visible = true;
      garment.settle();
      for (let i = 0; i < 90; i++) garment.step(STEP);
    }
    this.render();
  }

  private dressed() {
    return [...new Set([this.base, this.top, ...this.changes.map((c) => c.garment)])].filter((g): g is Garment => g !== null);
  }

  /** Nobody sees an arm in a sleeve, or a shirt under a coat, so those are not drawn or simulated in full. */
  private cover() {
    const top = this.top;
    this.figure.sleeved([top, this.base].some((g) => g?.long && g.worn > 0.999), [top, this.base].some((g) => g && g.worn > 0.95));
    const over = top ?? this.changes.find((c) => c.layer === "top")?.garment;
    this.base?.under(over && !over.overhead ? over.fit : null);
    if (this.base) this.base.covered = !!top || this.changes.some((c) => c.layer === "top" && c.kind === "on" && c.t > 0.3);
    if (this.base) this.base.pressed = !!top || this.changes.some((c) => c.layer === "top" && c.kind === "on" && c.t > 2);
  }

  perform(kind: Move) {
    if (!this.still) this.move = { kind, t: 0 };
    else if (kind === "spin") this.rotate(Math.PI / 2);
  }

  hold(held: boolean) {
    this.held = held;
  }

  rotate(radians: number) {
    this.turn += radians;
    this.turning = radians * 40;
    if (this.still) {
      this.figure.root.rotation.y = this.turn;
      this.figure.root.updateMatrixWorld(true);
      this.dressed().forEach((g) => g.settle());
      this.render();
    }
  }

  /** Leans in while there is something to see up close. */
  private frameUp() {
    const far = Math.max(4.9, 2.5 / this.camera.aspect);
    this.camera.position.set(this.near * -0.35, 1.12 + this.near * 0.16, far * (1 - this.near * 0.2));
    this.camera.lookAt(0, 0.93 + this.near * 0.13, 0);
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Keep the whole figure in view with room for a jump.
    this.frameUp();
    this.camera.updateProjectionMatrix();
    this.sized = true;
    if (this.still || !this.running) this.render();
  }

  private start() {
    if (this.still) return this.render();
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const loop = (now: number) => {
      if (!this.running) return;
      this.frame = requestAnimationFrame(loop);
      const delta = Math.min(0.045, (now - this.last) / 1000);
      this.last = now;
      this.tick(delta);
      this.render();
    };
    this.frame = requestAnimationFrame(loop);
  }

  private stop() {
    this.running = false;
    cancelAnimationFrame(this.frame);
  }

  /** The pose for this instant, from whatever the figure is doing. */
  private pose(): { pose: Pose; hands: Hands; height: number; stiff: number } {
    const t = this.time;
    const breath = Math.sin(t * 1.7) * 0.012;
    const sway = Math.sin(t * 0.6) * 0.03;
    const idle: Pose = {
      ...poses.rest,
      pelvis: [0, 0, sway],
      spine: [0.02 + breath, Math.sin(t * 0.5) * 0.06, -sway * 1.4],
      head: [0.05, Math.sin(t * 0.42) * 0.28, sway * 0.5],
      legL: [0, 0.08, 0.035 - sway], legR: [0, -0.08, -0.035 - sway],
    };
    const wide = this.top && ["puffer", "hoodie", "parka"].includes(this.top.spec.cut) ? 0.09 : 0.03;
    idle.armL = [0.05, 0, 0.16 + wide];
    idle.armR = [0.05, 0, -0.16 - wide];
    if (!this.move) return { pose: idle, hands: {}, height: 0, stiff: 60 };

    const { kind, t: at } = this.move;
    if (kind === "pose") return { pose: { ...idle, legL: poses.hips.legL, legR: poses.hips.legR, spine: poses.hips.spine, head: [0.08, 0.22, -0.03] }, hands: gesture(this.top, this.since), height: 0, stiff: 80 };
    if (kind === "jump") {
      const crouch = at < 0.28 || at > 0.8;
      const air = THREE.MathUtils.clamp((at - 0.28) / 0.52, 0, 1);
      const bend = crouch ? 0.62 : 0.12;
      return {
        pose: {
          ...poses.rest,
          spine: [crouch ? 0.32 : -0.1, 0, 0],
          armL: [crouch ? 0.7 : -0.5, 0, crouch ? 0.3 : 1.75], armR: [crouch ? 0.7 : -0.5, 0, crouch ? -0.3 : -1.75],
          legL: [-bend, 0, crouch ? 0.05 : 0.26], legR: [-bend, 0, crouch ? -0.05 : -0.26],
          shinL: [bend * 1.9, 0, 0], shinR: [bend * 1.9, 0, 0], footL: [-bend * 0.9, 0.2, 0], footR: [-bend * 0.9, -0.2, 0],
        },
        hands: {},
        height: 4 * air * (1 - air) * 0.42 - (crouch ? 0.13 : 0),
        stiff: 260,
      };
    }
    if (kind === "strut") {
      const w = this.move.t * Math.PI * 2 * 5;
      const s = Math.sin(w);
      const lift = (phase: number) => Math.max(0, Math.sin(phase)) * 0.95;
      return {
        pose: {
          pelvis: [0, s * 0.16, Math.cos(w) * 0.05],
          spine: [-0.03, -s * 0.24, -Math.cos(w) * 0.05],
          head: [0, s * 0.1, 0],
          armL: [s * 0.55, 0, 0.14], foreL: [-0.35 - Math.max(0, -s) * 0.4, 0, 0],
          armR: [-s * 0.55, 0, -0.14], foreR: [-0.35 - Math.max(0, s) * 0.4, 0, 0],
          legL: [-s * 0.5, 0, -0.03], shinL: [lift(w + 1.9), 0, 0], footL: [0, 0.08, 0],
          legR: [s * 0.5, 0, 0.03], shinR: [lift(w + 1.9 + Math.PI), 0, 0], footR: [0, -0.08, 0],
        },
        hands: {},
        height: Math.abs(Math.cos(w)) * 0.022 - 0.03,
        stiff: 320,
      };
    }
    return { pose: { ...idle, armL: [0, 0, 0.5], armR: [0, 0, -0.5] }, hands: {}, height: 0, stiff: 90 };
  }

  private tick(delta: number) {
    if (!this.sized) return;
    this.time += delta;
    const lengths: Record<Move, number> = { strut: 4.6, spin: 1.5, jump: 1.05, pose: 3 };
    if (this.move) {
      const before = this.move.t;
      this.move.t += delta / lengths[this.move.kind];
      if (this.move.kind === "spin") {
        const eased = smoother(Math.min(1, this.move.t)) - smoother(before);
        this.turn += eased * Math.PI * 4;
      }
      if (this.move.t >= 1) this.move = null;
    }
    if (!this.held) {
      this.turn += this.turning * delta;
      this.turning *= Math.exp(-delta * 3.2);
      // Left alone, it comes back to face you.
      if (!this.move && Math.abs(this.turning) < 0.3) {
        const front = Math.round(this.turn / (Math.PI * 2)) * Math.PI * 2 + (this.changes.length > 0 ? 0.22 : Math.sin(this.time * 0.35) * 0.32);
        this.turn += (front - this.turn) * Math.min(1, delta * 1.3);
      }
    }

    // One thing at a time, though the next may start while the last is still flying off.
    const busy = this.changes.some((c) => c.kind !== "off" || c.t < routineFor(c.garment, c.kind).length(c.garment) * (c.kind === "off" ? 0.82 : 1));
    if (this.queue.length > 0 && !busy && !this.waiting.has(this.queue[0].garment)) {
      const next = this.queue.shift()!;
      if (next.kind === "off") {
        next.garment.mark();
        next.garment.covered = false;
        next.garment.fit.tie = 0;
        this[next.layer] = null;
      }
      this.changes.push({ ...next, t: 0 });
      if (next.kind === "on") {
        routineFor(next.garment, "on").play(0, next.garment);
        next.garment.settle();
        next.garment.group.visible = true;
      }
    }
    let body: ReturnType<ReturnType<typeof routineFor>["play"]> | null = null;
    for (const change of [...this.changes]) {
      const { garment, kind, layer } = change;
      const routine = routineFor(garment, kind);
      // Underneath is quick; the thing you came for takes its time.
      const length = routine.length(garment);
      change.t += delta * (layer !== "base" ? 1 : kind === "tie" ? 1.1 : 1.6);
      const act = routine.play(Math.min(change.t, length), garment);
      if (kind !== "off" || change.t < length * 0.82) body = act;
      if (change.t < length) continue;
      this.changes.splice(this.changes.indexOf(change), 1);
      if (kind === "off") garment.dispose();
      else if (kind === "on") {
        Object.assign(garment.fit, { on: [1, 1], held: [1, 1], open: [0, 0], tug: 0, done: 99, grip: 0 });
        garment.fit.offset.set(0, 0, 0);
        this[layer] = garment;
        if (this.queue.length === 0) {
          this.since = 0;
          this.perform("pose");
        }
      }
    }
    this.since += delta;
    this.cover();
    const coming = this.changes.find((c) => c.kind === "on" && !c.garment.overhead);
    this.hanger.visible = !!coming && coming.t < 1.5;
    if (coming && this.hanger.visible) {
      const gone = Math.max(0, coming.t - 0.8);
      if (gone === 0) {
        coming.garment.neck(this.hanger.position);
        this.hanger.position.y -= 0.035;
        this.hanger.rotation.y = this.figure.root.rotation.y;
      } else {
        this.hanger.position.y += delta * gone * 9;
        this.hanger.rotation.z = Math.sin(gone * 12) * 0.2;
      }
    }
    const lean = coming && coming.t > 0.3 ? 1 : this.since < 3 && this.changes.length === 0 ? 0.7 : 0;
    this.near += (lean - this.near) * Math.min(1, delta * 1.7);
    this.frameUp();
    this.trousers.material.color.lerp(this.legs, Math.min(1, delta * 4));

    const doing = this.pose();
    const { pose, hands, height, stiff } = body ? { ...doing, pose: body.pose, hands: body.hands, height: 0, stiff: 120 } : doing;
    this.figure.shrug += ((body?.shrug ?? 0) - this.figure.shrug) * Math.min(1, delta * 14);
    this.figure.ease(pose, hands, delta, stiff, Math.sqrt(stiff) * 1.35);
    const root = this.figure.root;
    root.rotation.y = this.turn;
    const rise = (height - root.position.y) * Math.min(1, delta * 22);
    root.position.y += rise;
    root.updateMatrixWorld(true);

    const dressed = this.dressed();
    this.ground.children.forEach((spot) => ((spot as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>).material.opacity = Math.max(0, 1 - Math.max(0, root.position.y) * 4)));
    this.ground.rotation.y = this.turn;
    // Most of a jump carries the clothes along; what is left over is what makes them fly up.
    for (const garment of dressed) garment.carry(rise * 0.78);
    // On a slow machine the cloth moves a little slower rather than the page.
    this.pace += (delta - this.pace) * 0.05;
    this.owed = Math.min(this.owed + delta, STEP * (this.pace > 0.026 ? 1 : 2));
    while (this.owed >= STEP) {
      for (const garment of dressed) garment.step(STEP);
      this.owed -= STEP;
    }
  }

  private render() {
    // On phones the shadow is redrawn every other frame.
    this.odd = !this.odd;
    this.renderer.shadowMap.autoUpdate = !small || this.still;
    this.renderer.shadowMap.needsUpdate = this.odd;
    this.trousers.update();
    for (const garment of this.dressed()) garment.publish();
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.stop();
    this.watch.disconnect();
    this.resizer.disconnect();
    [...this.dressed(), ...this.queue.map((q) => q.garment)].forEach((g) => g.dispose());
    release(this.hanger);
    release(this.ground);
    this.blot.dispose();
    this.figure.dispose();
    this.trousers.dispose();
    this.environment.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
