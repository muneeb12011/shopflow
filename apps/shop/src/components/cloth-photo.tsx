import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { prefersStill } from "@/lib/motion";
import { photoUrl } from "@/lib/photo";
import { Photo } from "./photo";

const COLS = 22;
const ROWS = 28;
const STEP = 1 / 90;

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
  uniform sampler2D map; uniform vec3 back;
  varying vec2 vUv; varying vec3 vN; varying vec3 vV;
  void main() {
    vec3 n = normalize(vN);
    bool front = dot(n, vV) > 0.0;
    if (!front) n = -n;
    vec3 light = normalize(vec3(-0.45, 0.55, 0.8));
    // A flat cloth shows the photo exactly as shot; only folds change it.
    float fold = dot(n, light) / light.z;
    float shade = clamp(1.0 + (fold - 1.0) * 0.85, 0.35, 1.22);
    float sheen = pow(max(0.0, dot(n, normalize(light + vV))), 60.0) * (1.0 - smoothstep(0.985, 1.0, n.z)) * 0.3;
    vec3 base = front ? texture2D(map, vUv).rgb : back;
    gl_FragColor = vec4(base * shade + sheen, 1.0);
  }`;

interface ClothPhotoProps {
  src: string;
  alt: string;
  category: string;
  back: string;
}

/**
 * The product photo printed on a hanging cloth. It can be grabbed, pulled and
 * let go; "cloth:drop" makes it fall off its pegs and a fresh one unroll.
 * The plain photo underneath is what shows without WebGL or with reduced motion.
 */
export default function ClothPhoto({ src, alt, category, back }: ClothPhotoProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = host.current;
    const rest = frameRef.current;
    if (!el || !rest || prefersStill()) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.domElement.style.cssText = "display:block;width:100%;height:100%";
    el.append(renderer.domElement);

    // One unit is one pixel on the resting plane, so the cloth lies exactly over the photo.
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(28, 1, 10, 9000);
    const geometry = new THREE.PlaneGeometry(1, 1, COLS, ROWS);
    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      side: THREE.DoubleSide,
      uniforms: { map: { value: null }, back: { value: new THREE.Color().setStyle(back, THREE.LinearSRGBColorSpace) } },
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    scene.add(mesh);

    const n = (COLS + 1) * (ROWS + 1);
    const at = new Float32Array(n * 3);
    const was = new Float32Array(n * 3);
    const home = new Float32Array(n * 3);
    let pinned = true;
    let restX = 1;
    let restY = 1;
    let height = 1;
    const id = (c: number, r: number) => r * (COLS + 1) + c;

    const hang = (rolled: boolean) => {
      for (let r = 0; r <= ROWS; r++) {
        for (let c = 0; c <= COLS; c++) {
          const i = id(c, r) * 3;
          at[i] = home[i];
          at[i + 1] = rolled ? home[1] - (r / ROWS) * height * 0.06 : home[i + 1];
          at[i + 2] = rolled ? Math.sin(r * 1.1) * 14 + Math.sin(c * 0.6) * 6 : 0;
          was[i] = at[i];
          was[i + 1] = at[i + 1];
          was[i + 2] = at[i + 2];
        }
      }
      pinned = true;
    };
    const measure = () => {
      const { clientWidth: w, clientHeight: h } = el;
      const outer = el.getBoundingClientRect();
      const inner = rest.getBoundingClientRect();
      if (!w || !h || !inner.width) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.position.z = h / 2 / Math.tan(THREE.MathUtils.degToRad(14));
      camera.updateProjectionMatrix();
      const cx = inner.left + inner.width / 2 - outer.left - w / 2;
      const cy = h / 2 - (inner.top + inner.height / 2 - outer.top);
      height = inner.height;
      restX = inner.width / COLS;
      restY = inner.height / ROWS;
      for (let r = 0; r <= ROWS; r++) {
        for (let c = 0; c <= COLS; c++) {
          const i = id(c, r) * 3;
          home[i] = cx + (c / COLS - 0.5) * inner.width;
          home[i + 1] = cy + (0.5 - r / ROWS) * inner.height;
        }
      }
      hang(false);
    };

    let grabbed = -1;
    const hand = new THREE.Vector3();
    let gust = 0;
    let wind = 0;
    let time = 0;
    let fallen = 0;
    const pull = (a: number, b: number, length: number) => {
      const i = a * 3;
      const j = b * 3;
      const x = at[j] - at[i];
      const y = at[j + 1] - at[i + 1];
      const z = at[j + 2] - at[i + 2];
      const d = Math.sqrt(x * x + y * y + z * z) || 1;
      const k = ((d - length) / d) * 0.5;
      at[i] += x * k; at[i + 1] += y * k; at[i + 2] += z * k;
      at[j] -= x * k; at[j + 1] -= y * k; at[j + 2] -= z * k;
    };
    const step = () => {
      time += STEP;
      const g = height * 2.6 * STEP * STEP;
      gust += (0 - gust) * 0.012;
      wind += (gust - wind) * 0.05;
      for (let r = 0; r <= ROWS; r++) {
        for (let c = 0; c <= COLS; c++) {
          const i = id(c, r) * 3;
          const x = at[i];
          const y = at[i + 1];
          const z = at[i + 2];
          const breeze = (Math.sin(time * 1.7 + c * 0.32 + r * 0.16) + Math.sin(time * 1.1 - c * 0.21)) * (0.9 + wind);
          at[i] += (x - was[i]) * 0.986;
          at[i + 1] += (y - was[i + 1]) * 0.986 - g;
          at[i + 2] += (z - was[i + 2]) * 0.98 + breeze * height * 0.55 * STEP * STEP * (r / ROWS) - z * 0.0004;
          was[i] = x;
          was[i + 1] = y;
          was[i + 2] = z;
        }
      }
      for (let pass = 0; pass < 7; pass++) {
        for (let r = 0; r <= ROWS; r++) {
          for (let c = 0; c <= COLS; c++) {
            if (c < COLS) pull(id(c, r), id(c + 1, r), restX);
            if (r < ROWS) pull(id(c, r), id(c, r + 1), restY);
          }
        }
        if (pinned) {
          for (let c = 0; c <= COLS; c++) {
            const i = c * 3;
            at[i] = home[i];
            at[i + 1] = home[i + 1];
            at[i + 2] = 0;
          }
        }
        if (grabbed >= 0) {
          const i = grabbed * 3;
          at[i] += (hand.x - at[i]) * 0.5;
          at[i + 1] += (hand.y - at[i + 1]) * 0.5;
          at[i + 2] += (hand.z - at[i + 2]) * 0.5;
        }
      }
    };

    let running = false;
    let raf = 0;
    let last = 0;
    let owed = 0;
    const loop = (now: number) => {
      if (!running) return;
      raf = requestAnimationFrame(loop);
      const delta = Math.min(0.034, (now - last) / 1000 || 0);
      last = now;
      owed += delta;
      while (owed >= STEP) {
        step();
        owed -= STEP;
      }
      if (!pinned && (fallen += delta) > 0.95) hang(true);
      const position = geometry.getAttribute("position") as THREE.BufferAttribute;
      (position.array as Float32Array).set(at);
      position.needsUpdate = true;
      geometry.computeVertexNormals();
      renderer.render(scene, camera);
    };

    let disposed = false;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    const inner = rest.getBoundingClientRect();
    const ratio = inner.width / Math.max(1, inner.height);
    let texture: THREE.Texture | null = null;
    loader.load(photoUrl(src, 1000, Math.round(1000 / ratio)), (loaded) => {
      if (disposed) return loaded.dispose();
      loaded.colorSpace = THREE.NoColorSpace;
      loaded.anisotropy = 8;
      texture = loaded;
      material.uniforms.map.value = loaded;
      measure();
      gust = 5;
      viewer.observe(el);
      setReady(true);
    });

    const resizer = new ResizeObserver(() => texture && measure());
    resizer.observe(rest);
    const viewer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(raf);
      running = entry.isIntersecting;
      if (running) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    });

    const place = (e: PointerEvent, z: number) => {
      const box = el.getBoundingClientRect();
      const reach = (camera.position.z - z) / camera.position.z;
      hand.set((e.clientX - box.left - box.width / 2) * reach, (box.height / 2 - (e.clientY - box.top)) * reach, z);
    };
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || !pinned || !texture) return;
      place(e, 0);
      let best = Infinity;
      for (let r = 2; r <= ROWS; r++) {
        for (let c = 0; c <= COLS; c++) {
          const i = id(c, r) * 3;
          const d = (at[i] - hand.x) ** 2 + (at[i + 1] - hand.y) ** 2;
          if (d < best) {
            best = d;
            grabbed = id(c, r);
          }
        }
      }
      if (best > (height * 0.12) ** 2) grabbed = -1;
      else place(e, height * 0.16);
    };
    let px = 0;
    let py = 0;
    const move = (e: PointerEvent) => {
      if (grabbed >= 0) place(e, height * 0.16);
      else if (e.pointerType === "mouse" && pinned) {
        // Passing a hand over the cloth pushes it back.
        place(e, 0);
        const speed = Math.min(40, Math.hypot(e.clientX - px, e.clientY - py));
        const size = height * 0.13;
        for (let i = 0; i < at.length; i += 3) {
          const d = ((at[i] - hand.x) ** 2 + (at[i + 1] - hand.y) ** 2) / (size * size);
          if (d < 4) at[i + 2] -= Math.exp(-d) * speed * 0.07;
        }
      }
      px = e.clientX;
      py = e.clientY;
    };
    const up = () => (grabbed = -1);
    const drop = () => {
      if (!pinned || !texture) return;
      grabbed = -1;
      pinned = false;
      fallen = 0;
      for (let i = 0; i < at.length; i += 3) was[i + 2] = at[i + 2] - Math.sin(i * 0.05) * 1.6 - 1.5;
    };
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    rest.addEventListener("cloth:drop", drop);

    return () => {
      disposed = true;
      running = false;
      cancelAnimationFrame(raf);
      viewer.disconnect();
      resizer.disconnect();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      rest.removeEventListener("cloth:drop", drop);
      geometry.dispose();
      material.dispose();
      texture?.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      setReady(false);
    };
  }, [src, back]);

  return (
    <>
      <div className="absolute inset-[9%]">
        <div ref={frameRef} data-cloth style={{ viewTransitionName: "product-photo" }} className="h-full w-full">
          <Photo src={src} alt={alt} category={category} unroll={false} priority sizes="(min-width:768px) 45vw, 90vw" className={`h-full w-full ${ready ? "opacity-0" : ""}`} />
        </div>
      </div>
      <div ref={host} aria-hidden className={`absolute inset-0 touch-pan-y select-none ${ready ? "cursor-grab active:cursor-grabbing" : "pointer-events-none"}`} />
    </>
  );
}
