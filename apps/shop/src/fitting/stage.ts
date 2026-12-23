import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Figure, poses, type Pose } from "./figure";
import { Garment, Trousers } from "./garment";
import type { Wearable } from "./wardrobe";

export type Move = "strut" | "spin" | "jump" | "pose";
const STEP = 1 / 75;
const smoother = (t: number) => THREE.MathUtils.smootherstep(t, 0, 1);

interface Change {
  garment: Garment;
  /** Runs from 0 to 1 over the length of the action. */
  t: number;
  kind: "on" | "off";
  /** How far on it was when it started coming off. */
  from: number;
}

/** The room, the figure and whatever it is wearing. Knows nothing about React. */
export class Stage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(26, 1, 0.1, 40);
  private figure = new Figure();
  private trousers = new Trousers(this.figure);
  private legs = new THREE.Color("#20222a");
  private worn: Garment[] = [];
  private changes: Change[] = [];
  private queue: (() => void)[] = [];
  private key = new THREE.DirectionalLight("#fff4e6", 2.6);
  private environment: THREE.Texture;
  private frame = 0;
  private running = false;
  private last = 0;
  private owed = 0;
  private time = 0;
  private move: { kind: Move; t: number } | null = null;
  private turn = 0;
  private turning = 0;
  private held = false;
  private sized = false;
  private watch: IntersectionObserver;
  private resizer: ResizeObserver;

  constructor(private host: HTMLElement, private still: boolean) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 0.86;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.cssText = "display:block;width:100%;height:100%";
    host.append(this.renderer.domElement);

    const generator = new THREE.PMREMGenerator(this.renderer);
    this.environment = generator.fromScene(new RoomEnvironment(), 0.04).texture;
    generator.dispose();
    this.scene.environment = this.environment;
    this.scene.environmentIntensity = 0.62;
    this.key.position.set(-1.8, 4.6, 2.8);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    this.key.shadow.radius = 5;
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.012;
    Object.assign(this.key.shadow.camera, { left: -1.4, right: 1.4, top: 2.1, bottom: -1.4, near: 1, far: 9 });
    this.key.target.position.set(0, 0.9, 0);
    const rim = new THREE.DirectionalLight("#dfe8ff", 1.7);
    rim.position.set(2.6, 2.4, -2.6);
    const fill = new THREE.DirectionalLight("#ffffff", 0.9);
    fill.position.set(0.8, -0.4, 3);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(4, 40), new THREE.ShadowMaterial({ opacity: 0.28 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(this.key, this.key.target, rim, fill, floor, this.figure.root, this.trousers.group);
    this.figure.snap(poses.rest);

    this.resizer = new ResizeObserver(() => this.resize());
    this.resizer.observe(host);
    this.resize();
    this.watch = new IntersectionObserver(([entry]) => (entry.isIntersecting ? this.start() : this.stop()));
    this.watch.observe(host);
  }

  /** Changes into a new outfit: the old top comes off, then the new pieces go on. */
  wear(look: Wearable) {
    this.legs.set(look.legs);
    const pieces: Garment[] = [];
    if (look.under) {
      pieces.push(new Garment({ cut: "front", cloth: "jersey", color: look.under, trim: look.under, tie: look.tie }, this.figure));
    }
    pieces.push(new Garment(look, this.figure));
    if (pieces.length > 1) pieces[0].tucked = 1;

    // Anything still being put on or waiting is dropped in favour of this.
    this.queue = [];
    for (const change of this.changes) if (change.kind === "on" && !this.worn.includes(change.garment)) this.worn.push(change.garment);
    this.changes = this.changes.filter((c) => c.kind === "off");

    if (this.still) {
      this.worn.forEach((g) => g.dispose());
      this.trousers.material.color.copy(this.legs);
      this.figure.hips.color.copy(this.legs);
      this.figure.sleeved(pieces.some((g) => g.long));
      this.figure.root.updateMatrixWorld(true);
      this.worn = pieces;
      for (const garment of pieces) {
        garment.worn = 1;
        garment.settle();
        this.scene.add(garment.group);
      }
      for (let i = 0; i < 90; i++) pieces.forEach((g) => g.step(STEP));
      this.render();
      return;
    }
    this.move = null;
    [...this.worn].reverse().forEach((garment, i) => {
      this.changes.push({ garment, t: -i * 0.17, kind: "off", from: garment.worn });
    });
    this.worn = [];
    pieces.forEach((garment) => this.queue.push(() => {
      this.figure.root.updateMatrixWorld(true);
      garment.worn = 0;
      garment.offset.set(0, 2.2, 0);
      garment.settle();
      this.scene.add(garment.group);
      this.changes.push({ garment, t: 0, kind: "on", from: 0 });
    }));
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
      this.worn.forEach((g) => g.settle());
      this.render();
    }
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Keep the whole figure in view with room for a jump.
    this.camera.position.set(0, 1.12, Math.max(4.9, 2.5 / this.camera.aspect));
    this.camera.lookAt(0, 0.93, 0);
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
  private pose(): { pose: Pose; height: number; stiff: number } {
    const t = this.time;
    const breath = Math.sin(t * 1.7) * 0.012;
    const sway = Math.sin(t * 0.6) * 0.03;
    const on = this.changes.find((c) => c.kind === "on");
    if (on || this.queue.length > 0) {
      const reach = on ? on.t < 0.62 : true;
      const overhead = on?.garment.overhead ?? true;
      return { pose: reach ? (overhead ? poses.reach : poses.back) : poses.rest, height: 0, stiff: 130 };
    }
    const idle: Pose = {
      ...poses.rest,
      pelvis: [0, 0, sway],
      spine: [0.02 + breath, Math.sin(t * 0.5) * 0.06, -sway * 1.4],
      head: [0.05, Math.sin(t * 0.42) * 0.28, sway * 0.5],
      legL: [0, 0.08, 0.035 - sway], legR: [0, -0.08, -0.035 - sway],
    };
    if (!this.move) return { pose: idle, height: 0, stiff: 60 };

    const { kind, t: at } = this.move;
    if (kind === "pose") return { pose: poses.hips, height: 0, stiff: 80 };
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
        height: Math.abs(Math.cos(w)) * 0.022 - 0.03,
        stiff: 320,
      };
    }
    return { pose: { ...idle, armL: [0, 0, 0.5], armR: [0, 0, -0.5] }, height: 0, stiff: 90 };
  }

  private tick(delta: number) {
    if (!this.sized) return;
    this.time += delta;
    const lengths: Record<Move, number> = { strut: 4.6, spin: 1.5, jump: 1.05, pose: 2.6 };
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
        const front = Math.round(this.turn / (Math.PI * 2)) * Math.PI * 2 + Math.sin(this.time * 0.35) * 0.32;
        this.turn += (front - this.turn) * Math.min(1, delta * 1.3);
      }
    }

    if (this.queue.length > 0 && !this.changes.some((c) => c.kind === "on" || c.t < 0.3)) this.queue.shift()!();
    for (const change of [...this.changes]) {
      const { garment } = change;
      if (change.kind === "on") {
        change.t = Math.min(1, change.t + delta / 1.25);
        const drop = Math.min(1, change.t / 0.3);
        garment.offset.y = 2.2 * (1 - drop) ** 2;
        garment.worn = smoother(THREE.MathUtils.clamp((change.t - 0.26) / 0.62, 0, 1));
        if (change.t >= 1) {
          garment.offset.set(0, 0, 0);
          garment.worn = 1;
          this.worn.push(garment);
          this.changes.splice(this.changes.indexOf(change), 1);
          if (this.queue.length === 0) this.perform("pose");
        }
      } else {
        change.t += delta / 0.75;
        const t = Math.max(0, change.t);
        garment.worn = change.from * (1 - smoother(Math.min(1, t * 1.7)));
        garment.offset.set(t * t * 2.6, t * 0.7 - t * t * 0.3, 0);
        if (t >= 1) {
          garment.dispose();
          this.changes.splice(this.changes.indexOf(change), 1);
        }
      }
    }
    this.trousers.material.color.lerp(this.legs, Math.min(1, delta * 4));
    this.figure.hips.color.copy(this.trousers.material.color);
    this.figure.sleeved(this.worn.some((g) => g.long));

    const { pose, height, stiff } = this.pose();
    this.figure.ease(pose, delta, stiff, Math.sqrt(stiff) * 1.35);
    const root = this.figure.root;
    root.rotation.y = this.turn;
    const rise = (height - root.position.y) * Math.min(1, delta * 22);
    root.position.y += rise;
    root.updateMatrixWorld(true);

    const dressed = [...this.worn, ...this.changes.map((c) => c.garment)];
    // Most of a jump carries the clothes along; what is left over is what makes them fly up.
    for (const garment of dressed) garment.carry(rise * 0.78);
    this.owed = Math.min(this.owed + delta, STEP * 3);
    while (this.owed >= STEP) {
      for (const garment of dressed) garment.step(STEP);
      this.owed -= STEP;
    }
  }

  private render() {
    this.trousers.update();
    for (const garment of [...this.worn, ...this.changes.map((c) => c.garment)]) garment.publish();
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.stop();
    this.watch.disconnect();
    this.resizer.disconnect();
    [...this.worn, ...this.changes.map((c) => c.garment)].forEach((g) => g.dispose());
    this.figure.dispose();
    this.trousers.dispose();
    this.environment.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
