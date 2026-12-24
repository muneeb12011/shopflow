import * as THREE from "three";
import { Pace } from "@/lib/pace";
import { release, studio } from "@/lib/studio";
import { acts } from "./acts";
import type { LiveName } from "./catalogue";
import { lens, type Act } from "./kit";

const small = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
const FOV = 24;

/** One product on a floor, doing its thing. Knows nothing about React. */
export class LiveStage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  private environment: THREE.Texture;
  private room = new THREE.Color("#ffffff");
  private floor: THREE.Mesh<THREE.CircleGeometry, THREE.ShadowMaterial>;
  private act: Act | null = null;
  private next: { act: Act; ready: boolean } | null = null;
  /** Still being prepared for the graphics card, so it must not be thrown away yet. */
  private busy = new Set<Act>();
  /** Asked for, but not built until the one on the floor has left, so nothing on screen freezes. */
  private wanted: LiveName | null = null;
  private pace: Pace;
  private odd = false;
  private gone = false;
  private t = 0;
  /** 0 off the floor, 1 fully there. */
  private here = 0;
  private yaw = 0;
  private spin = 0;
  private held = false;
  private running = false;
  private frame = 0;
  private last = 0;
  private clock = 0;
  private watch: IntersectionObserver;
  private resizer: ResizeObserver;

  constructor(private host: HTMLElement, private still: boolean, room: string, private ended?: () => void) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.75));
    this.pace = new Pace(this.renderer);
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.transmissionResolutionScale = small ? 0.5 : 0.8;
    this.renderer.domElement.style.cssText = "display:block;width:100%;height:100%";
    host.append(this.renderer.domElement);
    this.room.set(room);
    this.scene.background = this.room.clone();

    const lamps = studio();
    const generator = new THREE.PMREMGenerator(this.renderer);
    this.environment = generator.fromScene(lamps, 0.03).texture;
    release(lamps);
    generator.dispose();
    this.scene.environment = this.environment;
    this.scene.environmentIntensity = 0.85;
    const key = new THREE.DirectionalLight("#fff1e0", 2.2);
    key.position.set(-2.4, 5, 3.4);
    key.castShadow = true;
    key.shadow.mapSize.setScalar(small ? 1024 : 2048);
    key.shadow.radius = 6;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.012;
    Object.assign(key.shadow.camera, { left: -2.2, right: 2.2, top: 2.6, bottom: -2.2, near: 1, far: 12 });
    const rim = new THREE.DirectionalLight("#dfe8ff", 1.5);
    rim.position.set(3, 2.6, -3);
    const front = new THREE.DirectionalLight("#ffffff", 0.7);
    front.position.set(0.6, 1.2, 5);
    this.floor = new THREE.Mesh(new THREE.CircleGeometry(12, 48), new THREE.ShadowMaterial({ opacity: 0.26 }));
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.scene.add(key, rim, front, this.floor);

    this.resizer = new ResizeObserver(() => this.resize());
    this.resizer.observe(host);
    this.watch = new IntersectionObserver(([entry]) => (entry.isIntersecting ? this.start() : this.stop()));
    this.watch.observe(host);
  }

  /** Puts another product on the floor once its graphics are ready, in a room of its own colour. */
  show(name: LiveName, room: string) {
    this.room.set(room);
    this.wanted = name;
    if (this.next) this.drop(this.next.act);
    this.next = null;
    if (!this.act || !this.running) this.build();
  }

  private build() {
    const act = acts[this.wanted!]();
    this.wanted = null;
    act.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const material = [o.material].flat()[0] as THREE.MeshPhysicalMaterial;
      const clear = material.transparent || material.transmission > 0 || material instanceof THREE.ShaderMaterial;
      o.castShadow = !clear || material.transmission > 0;
      o.receiveShadow = !clear;
    });
    act.play(this.still ? act.rest : 0);
    act.root.visible = false;
    this.scene.add(act.root);
    const next = { act, ready: this.still };
    this.next = next;
    if (this.still) {
      this.swap();
      this.here = 1;
      (this.scene.background as THREE.Color).copy(this.room);
      this.resize();
      return;
    }
    const ready = () => {
      next.ready = true;
      this.busy.delete(act);
      if (this.gone) this.free();
      else if (this.next !== next && this.act !== act) this.drop(act);
    };
    this.busy.add(act);
    act.root.visible = true;
    this.renderer.compileAsync(act.root, this.camera, this.scene).then(ready, ready);
    act.root.visible = false;
  }

  private drop(act: Act) {
    this.scene.remove(act.root);
    if (this.busy.has(act)) return;
    release(act.root);
  }

  private swap() {
    if (this.act) this.drop(this.act);
    this.act = this.next!.act;
    this.next = null;
    this.act.root.visible = true;
    this.t = 0;
    this.here = 0;
    this.yaw = this.spin = 0;
    this.resize();
  }

  /** From the top. */
  replay() {
    this.t = 0;
  }

  hold(held: boolean) {
    this.held = held;
  }

  rotate(by: number) {
    this.yaw += by;
    this.spin = by * 60;
    if (this.still) this.render();
  }

  /** Stops the clock at one moment and draws it. */
  freeze(t: number) {
    this.stop();
    if (this.wanted) this.build();
    if (this.next) this.swap();
    this.here = 1;
    (this.scene.background as THREE.Color).copy(this.room);
    this.act!.play(t);
    this.clock = 0;
    this.render();
  }

  private start() {
    if (this.running || this.still) return;
    this.running = true;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private stop() {
    this.running = false;
    cancelAnimationFrame(this.frame);
  }

  private tick = (now: number) => {
    if (!this.running) return;
    this.frame = requestAnimationFrame(this.tick);
    const passed = (now - this.last) / 1000;
    const delta = Math.min(0.05, passed);
    if (this.pace.tick(passed)) this.fit();
    this.last = now;
    this.clock += delta;
    if (this.wanted || this.next) {
      this.here = Math.max(0, this.here - delta * 5);
      if (this.here === 0 || !this.act) {
        if (this.act) this.act.root.visible = false;
        if (this.wanted) this.build();
        else if (this.next?.ready) this.swap();
      }
    } else this.here = Math.min(1, this.here + delta * 2.4);
    (this.scene.background as THREE.Color).lerp(this.room, Math.min(1, delta * 7));
    if (this.act) {
      if (this.here > 0.7) this.t += delta;
      if (this.t > this.act.length) {
        this.t = 0;
        this.ended?.();
      }
      this.act.play(this.t);
    }
    if (!this.held) {
      this.yaw += this.spin * delta;
      this.spin *= Math.exp(-delta * 3);
      // Left alone, it turns back to its best side.
      this.yaw -= Math.sin(this.yaw) * Math.min(1, delta * 0.7);
    }
    this.render();
  };

  private render() {
    if (!this.act) return;
    const { root, view } = this.act;
    root.rotation.y = (view.yaw ?? 0) + this.yaw + Math.sin(this.clock * 0.45) * 0.09;
    const size = THREE.MathUtils.smootherstep(this.here, 0, 1);
    root.scale.setScalar(Math.max(0.001, size));
    // Phones and slower machines redraw the shadow every other frame.
    this.odd = !this.odd;
    this.renderer.shadowMap.autoUpdate = this.still || !this.running || (!small && !this.pace.slow);
    this.renderer.shadowMap.needsUpdate = this.odd;
    this.renderer.render(this.scene, this.camera);
  }

  /** Mist and flames are sized in real pixels. */
  private fit() {
    lens.value = this.renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.fit();
    this.camera.aspect = w / h;
    if (this.act) {
      const { y, r, pitch = 0.12 } = this.act.view;
      const away = r / Math.sin(THREE.MathUtils.degToRad(FOV / 2)) / Math.min(1, w / h);
      this.camera.position.set(0, y + Math.sin(pitch) * away, Math.cos(pitch) * away);
      this.camera.lookAt(0, y, 0);
    }
    this.camera.updateProjectionMatrix();
    this.render();
  }

  dispose() {
    this.gone = true;
    this.stop();
    this.watch.disconnect();
    this.resizer.disconnect();
    this.renderer.domElement.remove();
    this.free();
  }

  private free() {
    if (this.busy.size > 0) return;
    release(this.scene);
    this.environment.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
