import type { Product } from "@shopflow/api-client";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useLocation } from "wouter";
import { formatCurrency } from "@/lib/format";
import { prefersStill } from "@/lib/motion";
import { photoUrl } from "@/lib/photo";
import { worldOf } from "@/lib/worlds";

const SAMPLES = 700;
const SEG = 28; // slices along each photo
const ROWS = 4; // slices across the ribbon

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
  varying vec2 vUv; varying vec3 vN; varying vec3 vV;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;
const fragmentShader = /* glsl */ `
  uniform sampler2D map; uniform vec3 back; uniform float ready; uniform float lit;
  varying vec2 vUv; varying vec3 vN; varying vec3 vV;
  void main() {
    vec3 n = normalize(vN);
    float side = dot(n, vV);
    bool front = side > 0.0;
    vec3 photo = mix(back, texture2D(map, vUv).rgb, ready);
    vec3 base = front ? photo : back;
    float facingAmount = abs(side);
    float shade = mix(0.62, 1.0, smoothstep(0.0, 0.75, facingAmount));
    vec3 h = normalize(vV + normalize(vec3(-0.35, 0.8, 0.6)));
    float gloss = pow(abs(dot(n, h)), 42.0) * (front ? 0.16 : 0.28);
    gl_FragColor = vec4(base * shade + gloss + lit * 0.08, 1.0);
  }`;

interface Panel {
  product: Product;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  slot: number;
}

export default function ProductRibbon({ products }: { products: Product[] }) {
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
      return; // No WebGL: the headline and buttons stand on their own.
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
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");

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
        },
      });
      materials.push(material);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      group.add(mesh);
      return { product, mesh, slot };
    });

    let disposed = false;
    const loading = new Set<number>();
    panels.forEach(({ product }) => {
      if (loading.has(product.id)) return;
      loading.add(product.id);
      loader.load(photoUrl(product.imageUrl, 448, 400), (texture) => {
        if (disposed) return texture.dispose();
        texture.colorSpace = THREE.NoColorSpace;
        texture.anisotropy = 4;
        textures.set(product.id, texture);
        panels.forEach((p) => {
          if (p.product.id === product.id) p.mesh.material.uniforms.map.value = texture;
        });
        if (still) draw(0);
      });
    });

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

    const raycaster = new THREE.Raycaster();
    const pick = () => {
      raycaster.setFromCamera(pointer, camera);
      panels.forEach((panel) => (panel.mesh.geometry.boundingSphere = null));
      const hit = raycaster.intersectObjects(group.children, false)[0];
      return hit ? { panel: panels.find((q) => q.mesh === hit.object)!, point: hit.point } : null;
    };

    let last = 0;
    let time = 0;
    const draw = (delta: number) => {
      time += delta;
      const rest = 0.42;
      velocity += (rest - velocity) * Math.min(1, delta * (dragging ? 9 : 1.7));
      flow += velocity * delta;
      wave.lerp(waveGoal, Math.min(1, delta * 9));
      write(time);
      group.rotation.y += ((pointer.x > 1 ? 0 : pointer.x) * 0.07 - group.rotation.y) * Math.min(1, delta * 3);
      group.rotation.x += ((pointer.y > 1 ? 0 : -pointer.y) * 0.05 - group.rotation.x) * Math.min(1, delta * 3);
      renderer.render(scene, camera);
    };

    let frame = 0;
    let running = false;
    let sincePick = 0;
    const loop = (now: number) => {
      if (!running) return;
      frame = requestAnimationFrame(loop);
      const delta = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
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
      camera.position.z = camera.aspect < 0.8 ? 15.5 : camera.aspect < 1.2 ? 14 : 12.6;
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
      panels.forEach((q) => q.mesh.geometry.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      blank.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [products]);

  return (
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
  );
}
