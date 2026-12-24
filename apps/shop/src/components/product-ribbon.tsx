import type { Category, Product } from "@shopflow/api-client";
import { useEffect, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { Link, useLocation } from "wouter";
import { Pace } from "@/lib/pace";
import { formatCurrency } from "@/lib/format";
import { prefersStill } from "@/lib/motion";
import { photoUrl } from "@/lib/photo";
import { axis, TUNNEL_START, windTunnel, WORLD_DEPTH } from "@/lib/ribbon-tunnel";
import { worldOf } from "@/lib/worlds";

const SAMPLES = 700;
const SEG = 28; // slices along each photo
const ROWS = 4; // slices across the ribbon
const DIVE = 0.17; // share of the scroll spent falling through the loop
const WORD_DEPTH = 3; // how far inside its category each name hangs
const RIM = 3.4; // size of the disc of colour at the mouth of the next category

/** The path the ribbon takes: in from the left, once around a loop, out to the right. */
function path(s: number, out: THREE.Vector3) {
  const t = s * 2 - 1;
  const loop = Math.exp(-((t * 2.1) ** 2));
  const a = t * Math.PI * 2.2;
  out.set(
    t * 11.5 - Math.sin(a) * 3.7 * loop,
    -Math.cos(a) * 2.05 * loop + 0.6 * loop - Math.sin(t * 3.6) * 0.5 - 0.15,
    Math.sin(t * Math.PI * 1.15) * 2.1 - 0.4,
  );
}

/** Position, direction and across-vector at even distances along the path. */
function measurePath() {
  const raw = Array.from({ length: SAMPLES + 1 }, (_, i) => {
    const p = new THREE.Vector3();
    path(i / SAMPLES, p);
    return p;
  });
  const lengths = [0];
  for (let i = 1; i <= SAMPLES; i++) lengths.push(lengths[i - 1] + raw[i].distanceTo(raw[i - 1]));
  const total = lengths[SAMPLES];

  const points: THREE.Vector3[] = [];
  let k = 0;
  for (let i = 0; i <= SAMPLES; i++) {
    const d = (i / SAMPLES) * total;
    while (k < SAMPLES - 1 && lengths[k + 1] < d) k++;
    const f = (d - lengths[k]) / (lengths[k + 1] - lengths[k] || 1);
    points.push(raw[k].clone().lerp(raw[k + 1], f));
  }

  const toViewer = new THREE.Vector3(0, 0, 1);
  const across: THREE.Vector3[] = [];
  const facing: THREE.Vector3[] = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const dir = points[Math.min(SAMPLES, i + 1)].clone().sub(points[Math.max(0, i - 1)]).normalize();
    const up = toViewer.clone().cross(dir).normalize();
    // The coloured back shows at both ends; half a turn brings the photos to
    // the front for the whole loop.
    const s = i / SAMPLES;
    const turn = Math.PI * (THREE.MathUtils.smoothstep(s, 0.1, 0.27) - 1 + THREE.MathUtils.smoothstep(s, 0.76, 0.93));
    up.applyAxisAngle(dir, turn + Math.sin(s * 9) * 0.22);
    across.push(up);
    facing.push(dir.clone().cross(up).normalize());
  }
  return { total, points, across, facing };
}

const vertexShader = /* glsl */ `
  varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vDepth;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
const fragmentShader = /* glsl */ `
  uniform sampler2D map; uniform vec3 back; uniform float ready; uniform float lit;
  uniform float fade; uniform float haze;
  varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vDepth;
  void main() {
    vec3 n = normalize(vN);
    float side = dot(n, vV);
    bool front = side > 0.0;
    vec3 photo = mix(back, texture2D(map, vec2(vUv.x, 1. - vUv.y)).rgb, ready);
    vec3 base = front ? photo : back;
    float facingAmount = abs(side);
    float shade = mix(0.62, 1.0, smoothstep(0.0, 0.75, facingAmount));
    vec3 h = normalize(vV + normalize(vec3(-0.35, 0.8, 0.6)));
    float gloss = pow(abs(dot(n, h)), 42.0) * (front ? 0.16 : 0.28);
    float alpha = fade * (1.0 - haze * smoothstep(7.0, 17.0, vDepth));
    if (alpha < 0.004) discard;
    gl_FragColor = vec4((base * shade + gloss + lit * 0.08) * alpha, alpha);
  }`;

interface Panel {
  product: Product;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  slot: number;
}

interface ProductRibbonProps {
  products: Product[];
  /** Set all three to let scrolling fly the viewer through the loop and down the coil. */
  track?: RefObject<HTMLElement | null>;
  categories?: Category[];
  catalogue?: Product[];
  onUnsupported?: () => void;
}

export default function ProductRibbon({ products, track, categories, catalogue, onUnsupported }: ProductRibbonProps) {
  const backdrop = useRef<HTMLDivElement>(null);
  const words = useRef<(HTMLAnchorElement | null)[]>([]);
  const unsupported = useRef(onUnsupported);
  unsupported.current = onUnsupported;
  const host = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<Product | null>(null);
  const [, navigate] = useLocation();
  const go = useRef(navigate);
  go.current = navigate;

  useEffect(() => {
    const el = host.current;
    if (!el || products.length === 0) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      unsupported.current?.(); // No WebGL: the headline and buttons stand on their own.
      return;
    }
    const still = prefersStill();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // photos pass through untouched
    renderer.domElement.style.cssText = "display:block;width:100%;height:100%";
    el.append(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
    const curve = measurePath();
    const ribbonWidth = 1.6;
    const photoLength = ribbonWidth * 1.12;
    const count = Math.ceil(curve.total / photoLength) + 1;
    const cycle = count * photoLength;

    const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    blank.needsUpdate = true;
    const textures = new Map<number, THREE.Texture>();
    const materials: THREE.ShaderMaterial[] = [];
    // Photos are unpacked off the main thread where the browser can, and handed to
    // the graphics card one per frame, so none of it interrupts the ride.
    const fetchPhoto = async (url: string) => {
      if (typeof createImageBitmap === "undefined") {
        const texture = await new THREE.TextureLoader().setCrossOrigin("anonymous").loadAsync(url);
        texture.flipY = false;
        return texture;
      }
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Photo ${response.status}`);
      const texture = new THREE.Texture(await createImageBitmap(await response.blob()));
      texture.flipY = false;
      texture.needsUpdate = true;
      return texture;
    };
    const arrived: { product: Product; texture: THREE.Texture }[] = [];

    const uv = new Float32Array((SEG + 1) * (ROWS + 1) * 2);
    const index: number[] = [];
    for (let i = 0; i <= SEG; i++) {
      for (let j = 0; j <= ROWS; j++) {
        const v = i * (ROWS + 1) + j;
        uv[v * 2] = i / SEG;
        uv[v * 2 + 1] = j / ROWS;
        if (i < SEG && j < ROWS) index.push(v, v + ROWS + 1, v + 1, v + 1, v + ROWS + 1, v + ROWS + 2);
      }
    }

    const group = new THREE.Group();
    scene.add(group);
    const panels: Panel[] = Array.from({ length: count }, (_, slot) => {
      const product = products[slot % products.length];
      const geometry = new THREE.BufferGeometry();
      const size = (SEG + 1) * (ROWS + 1) * 3;
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(size), 3).setUsage(THREE.DynamicDrawUsage));
      geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(size), 3).setUsage(THREE.DynamicDrawUsage));
      geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      geometry.setIndex(index);
      const material = new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        side: THREE.DoubleSide,
        uniforms: {
          map: { value: blank },
          back: { value: new THREE.Color().setStyle(worldOf(product.category).bg, THREE.LinearSRGBColorSpace) },
          ready: { value: 0 },
          lit: { value: 0 },
          fade: { value: 1 },
          haze: { value: 0 },
        },
        transparent: true,
        premultipliedAlpha: true,
      });
      materials.push(material);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      group.add(mesh);
      return { product, mesh, slot };
    });

    // The coil waiting behind the loop.
    const worlds = still || !track ? [] : (categories ?? []);
    const squeeze = THREE.MathUtils.clamp(el.clientWidth / el.clientHeight, 0.62, 1.3);
    const coil = windTunnel(worlds, catalogue ?? [], squeeze).map(({ product, geometry, z }, i) => {
      const material = panels[0].mesh.material.clone();
      material.uniforms.map.value = blank;
      material.uniforms.back.value = new THREE.Color().setStyle(worldOf(product.category).fg, THREE.LinearSRGBColorSpace);
      material.uniforms.haze.value = 1;
      materials.push(material);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.visible = false;
      mesh.renderOrder = -i - 1; // farthest first, so the haze blends properly
      scene.add(mesh);
      return { product, mesh, z, slot: 1000 + i };
    });

    let disposed = false;
    const loading = new Set<number>();
    const load = (product: Product) => {
      if (loading.has(product.id)) return;
      loading.add(product.id);
      fetchPhoto(photoUrl(product.imageUrl, 448, 400)).then((texture) => {
        if (disposed) return texture.dispose();
        arrived.push({ product, texture });
        if (still) draw(0);
      }, () => loading.delete(product.id));
    };
    const hang = () => {
      const next = arrived.shift();
      if (!next) return;
      const { product, texture } = next;
      texture.colorSpace = THREE.NoColorSpace;
      texture.anisotropy = 4;
      renderer.initTexture(texture);
      textures.set(product.id, texture);
      for (const p of [...panels, ...coil]) {
        if (p.product.id === product.id) p.mesh.material.uniforms.map.value = texture;
      }
    };
    panels.forEach((p) => load(p.product));
    // Fetch the coil's photos while the visitor is still at the top, not mid-flight.
    const early = setTimeout(() => coil.forEach((p) => load(p.product)), 1500);

    // Pointer, drag and scroll all feed one velocity.
    let flow = 0;
    let velocity = still ? 0 : 9;
    let dragging = false;
    let moved = 0;
    let lastX = 0;
    let scrollY = window.scrollY;
    let hoverSlot = -1;
    const pointer = new THREE.Vector2(9, 9);
    const wave = new THREE.Vector3(99, 99, 0);
    const waveGoal = new THREE.Vector3(99, 99, 0);
    let waveSize = 0;

    const p = new THREE.Vector3();
    const a = new THREE.Vector3();
    const n = new THREE.Vector3();
    const write = (time: number) => {
      const unfurl = still ? 1 : THREE.MathUtils.smootherstep(Math.min(1, time / 1.9), 0, 1);
      for (const panel of panels) {
        const start = ((((panel.slot * photoLength + flow) % cycle) + cycle) % cycle) - photoLength;
        const position = panel.mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
        const normal = panel.mesh.geometry.getAttribute("normal") as THREE.BufferAttribute;
        for (let i = 0; i <= SEG; i++) {
          const s = THREE.MathUtils.clamp((start + (i / SEG) * photoLength) / curve.total, 0, 1);
          const f = s * SAMPLES;
          const k = Math.min(SAMPLES - 1, Math.floor(f));
          p.copy(curve.points[k]).lerp(curve.points[k + 1], f - k);
          a.copy(curve.across[k]).lerp(curve.across[k + 1], f - k).normalize();
          n.copy(curve.facing[k]).lerp(curve.facing[k + 1], f - k).normalize();
          // Arrives as a tight straight line, then falls into its loop.
          p.x = THREE.MathUtils.lerp((s * 2 - 1) * 13, p.x, unfurl);
          p.y = p.y * unfurl + Math.sin(time * 0.9 + s * 10) * 0.09;
          p.z *= unfurl;
          const bump = waveSize * Math.exp(-((p.x - wave.x) ** 2 + (p.y - wave.y) ** 2) / 1.3);
          p.addScaledVector(n, bump * 0.55 * Math.sign(n.z || 1));
          for (let j = 0; j <= ROWS; j++) {
            const v = (j / ROWS - 0.5) * ribbonWidth;
            const id = i * (ROWS + 1) + j;
            position.setXYZ(id, p.x + a.x * v, p.y + a.y * v, p.z + a.z * v);
            normal.setXYZ(id, n.x, n.y, n.z);
          }
        }
        position.needsUpdate = true;
        normal.needsUpdate = true;
        const u = panel.mesh.material.uniforms;
        const loaded = u.map.value !== blank;
        u.ready.value = still ? Number(loaded) : u.ready.value + ((loaded ? 1 : 0) - u.ready.value) * 0.07;
        u.lit.value += ((panel.slot === hoverSlot ? 1 : 0) - u.lit.value) * 0.15;
      }
    };

    let progress = 0;
    let restZ = 12.6;
    let inside = -2;
    let dived = -1;
    const stretches: string[] = [];
    const centre = { x: 0, y: 0 };
    const spot = new THREE.Vector3();
    const root = document.documentElement;
    const clearNav = () => {
      root.style.removeProperty("--nav-bg");
      root.style.removeProperty("--nav-fg");
    };

    /** Scroll position to camera: through the loop first, then down the coil. */
    const parts = ([[".hero-up", -60], [".hero-down", 90]] as const).flatMap(([name, far]) => {
      const part = track?.current?.querySelector<HTMLElement>(name);
      return part ? [[part, far] as const] : [];
    });
    const ride = (delta: number) => {
      const box = track!.current!.getBoundingClientRect();
      const goal = THREE.MathUtils.clamp(-box.top / Math.max(1, box.height - innerHeight), 0, 1);
      progress += (goal - progress) * Math.min(1, delta * 7);
      if (Math.abs(goal - progress) < 0.0002) progress = goal;

      const dive = THREE.MathUtils.smoothstep(progress, 0, DIVE);
      const travel = THREE.MathUtils.clamp((progress - DIVE) / (1 - DIVE), 0, 1);
      const entry = TUNNEL_START + 3.5;
      const end = TUNNEL_START - worlds.length * WORLD_DEPTH + 5.5;
      const z = travel > 0 ? THREE.MathUtils.lerp(entry, end, travel) : THREE.MathUtils.lerp(restZ, entry, dive ** 1.35);

      // The lens widens as you fall in, so the loop rushes outwards past you.
      camera.fov = THREE.MathUtils.lerp(32, 82, dive);
      camera.updateProjectionMatrix();
      axis(z, centre);
      camera.position.set(centre.x, centre.y, z);
      axis(z - 5, centre);
      camera.up.set(Math.sin(travel * 5.5) * 0.55, 1, 0);
      camera.lookAt(centre.x, centre.y, z - 5);

      camera.updateMatrixWorld();

      group.scale.setScalar(1 + dive * 1.5);
      const heroFade = 1 - THREE.MathUtils.smoothstep(dive, 0.62, 0.9);
      group.visible = heroFade > 0.01;
      for (const p of panels) p.mesh.material.uniforms.fade.value = heroFade;
      for (const p of coil) {
        const depth = z - p.z;
        p.mesh.visible = dive > 0.02 && depth > -2.5 && depth < 19;
        if (!p.mesh.visible) continue;
        load(p.product);
        const u = p.mesh.material.uniforms;
        u.fade.value = THREE.MathUtils.smoothstep(dive, 0.1, 0.8);
        u.ready.value += ((u.map.value !== blank ? 1 : 0) - u.ready.value) * 0.09;
        u.lit.value += ((p.slot === hoverSlot ? 1 : 0) - u.lit.value) * 0.15;
      }

      const { clientWidth: w, clientHeight: h } = el;
      const focal = h / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));

      // The next category shows as a disc of its colour at the far end, until it swallows the screen.
      const depthIn = TUNNEL_START - z;
      const now = Math.min(worlds.length - 1, Math.floor(depthIn / WORLD_DEPTH));
      const next = worlds[now + 1];
      if (backdrop.current) {
        const here = now < 0 ? "var(--ground)" : worldOf(worlds[now].name).bg;
        const gap = (now + 1) * WORLD_DEPTH - depthIn;
        const reach = ((RIM * focal) / Math.max(0.05, gap)) * THREE.MathUtils.smoothstep(now < 0 ? dive : 1 - gap / WORLD_DEPTH, 0.05, 0.75);
        backdrop.current.style.background = next && dive > 0.02
          ? `radial-gradient(circle at 50% 50%, ${worldOf(next.name).bg} ${reach.toFixed(1)}px, ${here} ${(reach + 1.5).toFixed(1)}px)`
          : here;
      }
      if (now !== inside || (now >= 0 && box.bottom < 64)) {
        inside = now;
        if (now < 0 || box.bottom < 64) clearNav();
        else {
          root.style.setProperty("--nav-bg", worldOf(worlds[now].name).bg);
          root.style.setProperty("--nav-fg", worldOf(worlds[now].name).fg);
        }
      }

      const biggest = Math.min(w * 0.17, h * 0.3);
      worlds.forEach((world, i) => {
        const word = words.current[i];
        if (!word) return;
        const gap = i * WORLD_DEPTH + WORD_DEPTH - depthIn;
        const show = Math.min(THREE.MathUtils.smoothstep(gap, 1.1, 2.1), 1 - THREE.MathUtils.smoothstep(gap, 7.5, 9.5));
        const alpha = dive < 0.5 ? 0 : show;
        word.style.pointerEvents = alpha > 0.4 ? "auto" : "none";
        if (alpha <= 0.01) {
          word.style.opacity = "0";
          return;
        }
        // Ten letters across the coil's mouth at arm's length; shorter names run larger.
        const size = Math.min(biggest, (w * 1.1) / world.name.length) * (3.4 / Math.max(0.6, gap));
        word.style.opacity = alpha.toFixed(3);
        axis(TUNNEL_START - i * WORLD_DEPTH - WORD_DEPTH, centre);
        spot.set(centre.x, centre.y, TUNNEL_START - i * WORLD_DEPTH - WORD_DEPTH).project(camera);
        // A new cut of the letters means new layout, so that happens in steps and the scale fills in between.
        const wide = THREE.MathUtils.clamp(150 - gap * 11, 60, 125);
        const cut = Math.round(wide / 10) * 10;
        word.style.transform = `translate(${((spot.x * w) / 2).toFixed(1)}px, ${((-spot.y * h) / 2).toFixed(1)}px) translate(-50%,-50%) scale(${((size / 100) * (wide / cut)).toFixed(4)}, ${(size / 100).toFixed(4)})`;
        const stretch = `${cut}%`;
        if (stretches[i] !== stretch) word.style.fontStretch = stretches[i] = stretch;
      });
      // Moved directly: a variable on the root would restyle the whole page every frame.
      if (dive !== dived) {
        for (const [part, far] of parts) part.style.translate = `0 ${(dive * far).toFixed(3)}svh`;
      }
      dived = dive;
    };

    const raycaster = new THREE.Raycaster();
    const pick = () => {
      raycaster.setFromCamera(pointer, camera);
      panels.forEach((panel) => (panel.mesh.geometry.boundingSphere = null));
      const targets = [...(group.visible ? panels : []), ...coil.filter((q) => q.mesh.visible)];
      const hit = raycaster.intersectObjects(targets.map((q) => q.mesh), false)[0];
      return hit ? { panel: targets.find((q) => q.mesh === hit.object)!, point: hit.point } : null;
    };

    let last = 0;
    let time = 0;
    const draw = (delta: number) => {
      hang();
      time += delta;
      const rest = 0.42;
      velocity += (rest - velocity) * Math.min(1, delta * (dragging ? 9 : 1.7));
      flow += velocity * delta;
      wave.lerp(waveGoal, Math.min(1, delta * 9));
      if (worlds.length > 0 && track?.current) ride(delta);
      if (group.visible) write(time);
      group.rotation.y += ((pointer.x > 1 ? 0 : pointer.x) * 0.07 - group.rotation.y) * Math.min(1, delta * 3);
      group.rotation.x += ((pointer.y > 1 ? 0 : -pointer.y) * 0.05 - group.rotation.x) * Math.min(1, delta * 3);
      renderer.render(scene, camera);
    };

    const pace = new Pace(renderer);
    let frame = 0;
    let running = false;
    let sincePick = 0;
    const loop = (now: number) => {
      if (!running) return;
      frame = requestAnimationFrame(loop);
      const passed = (now - last) / 1000 || 0;
      const delta = Math.min(0.05, passed);
      last = now;
      pace.tick(passed);
      draw(delta);
      if (pointer.x <= 1 && !dragging && ++sincePick > 5) {
        sincePick = 0;
        updateHover();
      }
      waveSize += ((hoverSlot >= 0 ? 1 : 0) - waveSize) * 0.08;
    };

    const updateHover = () => {
      const hit = pick();
      const slot = hit?.panel.slot ?? -1;
      if (hit) waveGoal.copy(group.worldToLocal(hit.point.clone()));
      if (slot === hoverSlot) return;
      hoverSlot = slot;
      el.style.cursor = slot >= 0 ? "pointer" : "grab";
      setHovered(hit?.panel.product ?? null);
    };

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Phones see the loop itself; wide screens see the ribbon come and go.
      restZ = camera.aspect < 0.8 ? 15.5 : camera.aspect < 1.2 ? 14 : 12.6;
      camera.position.z = restZ;
      camera.updateProjectionMatrix();
      if (still) draw(0);
    };
    const resizer = new ResizeObserver(resize);
    resizer.observe(el);
    resize();

    const viewer = new IntersectionObserver(([entry]) => {
      running = entry.isIntersecting && !still;
      cancelAnimationFrame(frame);
      if (running) {
        last = performance.now();
        frame = requestAnimationFrame(loop);
      }
    });
    viewer.observe(el);

    const locate = (e: PointerEvent) => {
      const box = el.getBoundingClientRect();
      pointer.set(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2);
      if (label.current) label.current.style.transform = `translate(${e.clientX - box.left}px, ${e.clientY - box.top}px)`;
    };
    const onMove = (e: PointerEvent) => {
      if (dragging) {
        const dx = e.clientX - lastX;
        moved += Math.abs(dx);
        lastX = e.clientX;
        const perPixel = 13 / el.clientWidth;
        flow += dx * perPixel;
        velocity = THREE.MathUtils.clamp(dx * perPixel * 45, -14, 14);
        if (still) draw(0);
      }
      if (e.pointerType === "mouse") locate(e);
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      dragging = true;
      moved = 0;
      lastX = e.clientX;
    };
    const onUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      if (moved > 6) return;
      locate(e);
      const hit = pick();
      if (e.pointerType !== "mouse") pointer.set(9, 9);
      if (hit) go.current(`/products/${hit.panel.product.id}`);
    };
    const onLeave = () => {
      pointer.set(9, 9);
      hoverSlot = -1;
      setHovered(null);
    };
    const onCancel = () => (dragging = false);
    const onScroll = () => {
      const delta = window.scrollY - scrollY;
      scrollY = window.scrollY;
      if (!still) velocity = THREE.MathUtils.clamp(velocity + delta * 0.035, -9, 9);
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerleave", onLeave);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      disposed = true;
      running = false;
      cancelAnimationFrame(frame);
      viewer.disconnect();
      resizer.disconnect();
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("scroll", onScroll);
      clearTimeout(early);
      clearNav();
      for (const [part] of parts) part.style.translate = "";
      [...panels, ...coil].forEach((q) => q.mesh.geometry.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      blank.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [products, categories, catalogue, track]);

  /** Reaching a name by keyboard flies there. */
  const flyTo = (i: number) => {
    const el = track?.current;
    if (!el || !categories) return;
    const start = TUNNEL_START + 3.5;
    const end = TUNNEL_START - categories.length * WORLD_DEPTH + 5.5;
    const z = TUNNEL_START - i * WORLD_DEPTH - WORD_DEPTH + 3.6;
    const travel = Math.max(0, Math.min(1, (z - start) / (end - start)));
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + (DIVE + travel * (1 - DIVE)) * (el.offsetHeight - innerHeight), behavior: "instant" });
  };

  return (
    <>
      <div ref={backdrop} aria-hidden className="absolute inset-0 -z-10" />
      <div className="absolute inset-0" aria-hidden>
        <div ref={host} className="absolute inset-0 cursor-grab touch-pan-y select-none active:cursor-grabbing" />
        <div ref={label} className="pointer-events-none absolute left-0 top-0 z-10">
          {hovered && (
            <p className="ribbon ribbon-ink ribbon-tag translate-x-5 translate-y-5 whitespace-nowrap text-base">
              {hovered.name}
              <span className="font-medium">{formatCurrency(hovered.price)}</span>
            </p>
          )}
        </div>
      </div>
      {track && categories && (
        <nav aria-label="Categories">
          {categories.map((c, i) => (
            <Link
              key={c.id}
              ref={(node: HTMLAnchorElement | null) => { words.current[i] = node; }}
              href={`/products?category=${c.slug}`}
              onFocus={(e) => e.currentTarget.matches(":focus-visible") && flyTo(i)}
              className="ribbon absolute left-1/2 top-1/2 whitespace-nowrap font-display text-[100px] font-black! leading-none tracking-tight opacity-0 [contain:layout_style] will-change-transform [--notch:.35em]! [padding:.16em_.7em_.2em_.35em]! [transition:none]!"
              style={{ background: worldOf(c.name).bg, color: worldOf(c.name).fg, outlineColor: worldOf(c.name).fg }}
            >
              {c.name}
            </Link>
          ))}
        </nav>
      )}
    </>
  );
}
