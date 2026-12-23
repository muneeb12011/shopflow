import * as THREE from "three";
import { box, bump, clamp, Crowd, draw, during, film, group, metal, paint, pop, put, ramp, rod, Strip, turned, type Act } from "./kit";

/** Folded flat, then the cups swing out, the band stretches and the bass kicks. */
export function headphones(): Act {
  const root = new THREE.Group();
  const body = group(root, [0, 0.72, 0]);
  const black = paint("#1d1d21", { roughness: 0.5, clearcoat: 0.2 });
  const soft = paint("#26262b", { roughness: 0.85, sheen: 0.4 });
  const trim = metal("#b98d5f", 0.25);
  const band = put(body, new THREE.TorusGeometry(0.52, 0.042, 20, 80, Math.PI), black);
  band.scale.z = 2.3;
  const pad = put(body, new THREE.TorusGeometry(0.487, 0.036, 16, 64, Math.PI * 0.62), soft, [0, 0, 0], [0, 0, Math.PI * 0.19]);
  pad.scale.z = 2.3;
  const cups = [1, -1].map((side) => {
    const arm = group(body, [side * 0.52, 0, 0]);
    put(arm, box(0.03, 0.34, 0.08, 0.014), metal("#3a3a40", 0.35), [0, -0.08, 0]);
    const hinge = group(arm, [0, -0.24, 0]);
    put(hinge, new THREE.TorusGeometry(0.2, 0.018, 12, 40, Math.PI), black, [side * 0.02, 0, 0], [0, Math.PI / 2, 0]);
    const cup = group(hinge);
    cup.rotation.z = (-side * Math.PI) / 2;
    const shell = put(cup, turned([[0.17, -0.02], [0.215, 0], [0.225, 0.04], [0.2, 0.085], [0.13, 0.105], [0, 0.11]], 64), black);
    shell.scale.z = 0.88;
    put(cup, new THREE.TorusGeometry(0.155, 0.005, 8, 64), trim, [0, 0.1, 0], [Math.PI / 2, 0, 0]).scale.y = 0.88;
    const ear = put(cup, new THREE.TorusGeometry(0.145, 0.062, 20, 56), soft, [0, -0.055, 0], [Math.PI / 2, 0, 0]);
    ear.scale.set(1, 0.9, 1.05);
    put(cup, new THREE.CircleGeometry(0.11, 32), paint("#101013", { roughness: 1 }), [0, -0.03, 0], [Math.PI / 2, 0, 0]);
    return { arm, hinge, side, ear };
  });
  const waves = [0, 1, 2, 3, 4, 5].map((i) => put(body, new THREE.TorusGeometry(1, 0.022, 10, 72), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, depthWrite: false }), [0, 0, 0], [0, Math.PI / 2, 0]));
  return {
    root, length: 9, rest: 4.6, view: { y: 0.68, r: 1.04, yaw: 0.5, pitch: 0.1 },
    play(t) {
      const open = ramp(t, 0.4, 1.6) * (1 - ramp(t, 7.8, 8.8));
      const music = during(t, 2.4, 7.4, 0.5);
      const beat = (t * 2) % 1;
      const kick = Math.exp(-beat * 6) * music;
      body.position.y = 0.72 + open * 0.06 + kick * 0.02;
      body.rotation.z = Math.sin(t * Math.PI * 2) * 0.05 * music;
      const wide = 1 + open * 0.05;
      band.scale.x = pad.scale.x = wide;
      for (const { arm, hinge, side, ear } of cups) {
        arm.position.x = side * 0.52 * wide;
        arm.position.y = -open * 0.05;
        hinge.rotation.set(0, side * (1 - open) * 1.45, -side * open * 0.1 * bump(t, 1.2, 2.2));
        hinge.scale.setScalar(1 + kick * 0.05);
        ear.scale.z = 1.05 - kick * 0.12;
      }
      waves.forEach((wave, i) => {
        const side = i % 2 ? 1 : -1;
        const age = (beat + (i >> 1)) / 3;
        wave.position.set(side * (0.66 + age * 0.42), -0.28, 0);
        wave.scale.setScalar(0.16 + age * 0.34);
        (wave.material as THREE.MeshBasicMaterial).opacity = music * 0.75 * (1 - age) ** 1.4 * Math.min(1, age * 8);
      });
    },
  };
}

/** The lid flips, both buds rise, float round each other and drop back in. */
export function earbuds(): Act {
  const root = new THREE.Group();
  const white = paint("#fbfbfd", { roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.06 });
  const box1 = group(root);
  // One rounded case, cut straight through where the lid opens.
  const cut = (from: number, to: number) => {
    const shape = box(1.06, 0.8, 0.5, 0.22, 10);
    const at = shape.getAttribute("position");
    const normal = shape.getAttribute("normal");
    for (let i = 0; i < at.count; i++) {
      const y = clamp(at.getY(i), from, to);
      if (y !== at.getY(i) && Math.abs(normal.getY(i)) > 0.1) normal.setXYZ(i, 0, Math.sign(normal.getY(i)), 0);
      at.setY(i, y);
    }
    return shape;
  };
  put(box1, cut(-0.4, 0.148), white, [0, 0.4, 0]);
  put(box1, box(0.8, 0.012, 0.3, 0.005), paint("#e3e5ec", { roughness: 0.4 }), [0, 0.548, 0]);
  for (const x of [-0.2, 0.2]) put(box1, rod(0.115, 0.02), paint("#8d9099", { roughness: 0.6 }), [x, 0.547, 0]);
  const light = paint("#ffffff", { emissive: "#3ee06a", emissiveIntensity: 0 });
  put(box1, new THREE.SphereGeometry(0.014, 16, 12), light, [0, 0.4, 0.25]);
  const lid = group(box1, [0, 0.552, -0.24]);
  put(lid, cut(0.152, 0.4), white, [0, -0.152, 0.24]);
  const buds = [-1, 1].map((side) => {
    const bud = group(root);
    const inner = group(bud);
    put(inner, new THREE.CapsuleGeometry(0.04, 0.24, 10, 24), white, [0, -0.13, 0]);
    put(inner, rod(0.041, 0.02), metal("#c9ccd4"), [0, -0.27, 0]);
    const head = put(inner, new THREE.SphereGeometry(0.105, 36, 28), white, [side * -0.03, 0.06, 0.03]);
    head.scale.set(1.05, 0.95, 0.95);
    put(inner, turned([[0.035, 0], [0.07, 0.015], [0.076, 0.04], [0.06, 0.08], [0.032, 0.1], [0.028, 0.07]], 32), paint("#eceef4", { roughness: 0.6 }), [side * -0.1, 0.06, 0.05], [0, 0, side * 1.35]);
    put(inner, new THREE.CapsuleGeometry(0.014, 0.04, 6, 12), paint("#1b1b1f", { roughness: 0.7 }), [side * 0.02, 0.085, 0.127], [0, 0, 0.5]);
    return { bud, inner, side };
  });
  return {
    root, length: 8.5, rest: 4, view: { y: 0.74, r: 1.02, yaw: 0.3, pitch: 0.14 },
    play(t) {
      const open = pop(t, 0.4, 0.9) * (1 - ramp(t, 7.2, 7.7));
      lid.rotation.x = -open * 1.75;
      box1.position.y = bump(t, 7.55, 7.95) * 0.03;
      light.emissiveIntensity = 3 * during(t, 0.7, 7.4, 0.2) * (0.6 + 0.4 * Math.sin(t * 5));
      for (const { bud, inner, side } of buds) {
        const late = side > 0 ? 0.18 : 0;
        const up = ramp(t, 1 + late, 2.3 + late) * (1 - ramp(t, 5.7 + late, 7 + late));
        const free = ramp(t, 1.8, 3) * (1 - ramp(t, 5, 6.2));
        const a = free * ramp(t, 2, 6) * Math.PI * 2 + (side > 0 ? 0 : Math.PI);
        const r = 0.2 + free * 0.24;
        const turn = ramp(t, 2, 6) * Math.PI * 2;
        bud.position.set(Math.cos(turn) * r * side, 0.4 + up * 0.72 + Math.sin(t * 2 + side) * 0.03 * free, Math.sin(turn) * r * side * free);
        bud.visible = up > 0.001;
        inner.rotation.set(free * 0.2, Math.sin(a) * 0.3 * free + free * side * -0.5, side * free * 0.28);
      }
    },
  };
}

/** The strap curls round and the screen wakes to the real time, a heartbeat and closing rings. */
export function watch(): Act {
  const root = new THREE.Group();
  const it = group(root, [0, 0.78, 0]);
  const white = paint("#f1f1f3", { roughness: 0.7 });
  const shell = paint("#e9e9ee", { roughness: 0.25, clearcoat: 0.8 });
  put(it, turned([[0, -0.07], [0.3, -0.07], [0.345, -0.045], [0.36, 0], [0.352, 0.04], [0.325, 0.062], [0.3, 0.062]], 80), shell, [0, 0, 0], [Math.PI / 2, 0, 0]);
  put(it, rod(0.034, 0.05), metal("#d8dade"), [0.38, 0.08, 0], [0, 0, Math.PI / 2]);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 384;
  const ctx = canvas.getContext("2d")!;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  put(it, new THREE.CircleGeometry(0.302, 64), new THREE.MeshBasicMaterial({ map, toneMapped: false }), [0, 0, 0.063]);
  put(it, turned([[0.3, 0], [0.29, 0.012], [0, 0.02]], 64), paint("#ffffff", { roughness: 0, transparent: true, opacity: 0.1, clearcoat: 1 }), [0, 0, 0.062], [Math.PI / 2, 0, 0]);
  const straps = [1, -1].map((side) => {
    const strip = new Strip(0.36, 0.04, 60, white, (s) => 1 - 0.22 * ramp(s, 0, 0.3));
    it.add(strip.mesh);
    return { strip, side };
  });
  let shown = -1;
  const face = (t: number) => {
    const wake = ramp(t, 2.3, 2.8) * (1 - ramp(t, 8, 8.6));
    const tick = wake > 0 ? Math.round(t * 20) : -2;
    if (tick === shown) return;
    shown = tick;
    ctx.fillStyle = "#050507";
    ctx.fillRect(0, 0, 384, 384);
    if (wake > 0) {
      ctx.globalAlpha = wake;
      ctx.lineCap = "round";
      ctx.lineWidth = 17;
      [["#ff4314", 168, 0.86], ["#f6b71c", 146, 0.64], ["#37d67a", 124, 0.73]].forEach(([color, r, full], i) => {
        const part = ramp(t, 2.7 + i * 0.25, 4.6 + i * 0.25) * (full as number);
        ctx.strokeStyle = color as string;
        ctx.globalAlpha = wake * 0.22;
        ctx.beginPath();
        ctx.arc(192, 192, r as number, 0, 7);
        ctx.stroke();
        ctx.globalAlpha = wake;
        ctx.beginPath();
        ctx.arc(192, 192, r as number, -Math.PI / 2, -Math.PI / 2 + part * Math.PI * 2 + 0.001);
        ctx.stroke();
      });
      const now = new Date();
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.font = "700 72px system-ui, sans-serif";
      ctx.fillText(`${now.getHours()}:${String(now.getMinutes()).padStart(2, "0")}`, 192, 190);
      ctx.strokeStyle = "#ff5a7a";
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let x = 0; x <= 150; x += 2) {
        const p = ((x / 150) * 2 + 20 - t * 1.2) % 1;
        const y = Math.exp(-(((p - 0.5) / 0.025) ** 2)) * -34 + Math.exp(-(((p - 0.56) / 0.02) ** 2)) * 15 + Math.exp(-(((p - 0.75) / 0.05) ** 2)) * -7;
        ctx.lineTo(117 + x, 240 + y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    map.needsUpdate = true;
  };
  return {
    root, length: 9, rest: 5.6, view: { y: 0.76, r: 0.92, yaw: -0.45, pitch: 0.12 },
    play(t) {
      const k = 0.55 + 0.45 * (ramp(t, 0.4, 2) * (1 - ramp(t, 8, 8.9)));
      for (const { strip, side } of straps) {
        const bend = (Math.PI / 0.94) * k;
        strip.bend((s) => {
          const d = s * 1.18;
          const arc = Math.min(d, 0.94);
          const rest = d - arc;
          const a = bend * arc;
          return [side * (0.32 + Math.sin(a) / bend + rest * Math.cos(a)), -(1 - Math.cos(a)) / bend - rest * Math.sin(a)];
        });
      }
      it.rotation.x = -0.55 * (1 - ramp(t, 0.6, 2.2)) - 0.55 * ramp(t, 8, 8.9);
      it.rotation.y = Math.sin(clamp((t - 5.4) / 2, 0, 1) * Math.PI * 2) * 0.5;
      it.position.y = 0.78 + bump(t, 2.2, 2.7) * 0.03;
      face(t);
    },
  };
}

const ROWS = ["1234567890-=", "QWERTYUIOP[]", "ASDFGHJKL;'", "ZXCVBNM,./"];

/** A wave runs over the keys, then it types by itself while the light underneath moves. */
export function keyboard(): Act {
  const root = new THREE.Group();
  const deck = group(root, [0, 0.12, 0]);
  deck.rotation.x = 0.1;
  put(deck, box(1.98, 0.12, 0.76, 0.045, 6), paint("#232327", { roughness: 0.5, metalness: 0.3 }));
  const glow = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, on: { value: 1 } },
    vertexShader: "varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: "varying vec2 u; uniform float time,on; void main(){ float h=u.x*.9-time*.18+u.y*.2; vec3 c=.5+.5*cos(6.283*(h+vec3(0.,.33,.67))); gl_FragColor=vec4(mix(vec3(.02),c*c*1.5,on),1.);\n#include <colorspace_fragment>\n}",
  });
  put(deck, new THREE.PlaneGeometry(1.88, 0.66), glow, [0, 0.0605, 0], [-Math.PI / 2, 0, 0]);
  const dark = paint("#34353b", { roughness: 0.55 });
  const deep = paint("#222328", { roughness: 0.55 });
  const orange = paint("#ff5a1f", { roughness: 0.5 });
  const keys: { cap: THREE.Group; x: number; z: number; text: string }[] = [];
  const u = 0.118;
  const shapes = new Map<number, THREE.BufferGeometry>();
  const add = (text: string, col: number, row: number, wide: number, material: THREE.Material) => {
    if (!shapes.has(wide)) {
      const shape = box(wide * u - 0.012, 0.075, u - 0.012, 0.014, 3);
      const at = shape.getAttribute("position");
      for (let i = 0; i < at.count; i++) if (at.getY(i) > 0) at.setXYZ(i, at.getX(i) - Math.sign(at.getX(i)) * 0.009, at.getY(i), at.getZ(i) * 0.84);
      shapes.set(wide, shape);
    }
    const x = (col + wide / 2 - 7.75) * u;
    const z = (row - 2) * u + 0.002;
    const cap = group(deck, [x, 0.115, z]);
    put(cap, shapes.get(wide)!, material);
    if (text.length === 1) {
      const map = draw(64, 64, (ctx) => {
        ctx.fillStyle = "#ffffff";
        ctx.font = "600 40px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(text, 32, 46);
      });
      put(cap, new THREE.PlaneGeometry(0.06, 0.06), new THREE.MeshBasicMaterial({ map, transparent: true, color: "#eceef6" }), [0, 0.0385, 0], [-Math.PI / 2, 0, 0]);
    }
    keys.push({ cap, x, z, text });
  };
  const starts = [1, 1.5, 1.75, 2.25];
  add("esc", 0, 0, 1, orange);
  ROWS.forEach((row, r) => [...row].forEach((c, i) => add(c, starts[r] + i, r, 1, dark)));
  add("back", 13, 0, 2, deep);
  add("tab", 0, 1, 1.5, deep);
  add("\\", 13.5, 1, 1.5, deep);
  add("caps", 0, 2, 1.75, deep);
  add("enter", 12.75, 2, 2.25, orange);
  add("shift", 0, 3, 2.25, deep);
  add("shift2", 12.25, 3, 1.75, deep);
  add("up", 14, 3, 1, deep);
  for (const [name, col, wide] of [["ctrl", 0, 1.25], ["win", 1.25, 1.25], ["alt", 2.5, 1.25], [" ", 3.75, 6.25], ["fn", 10, 1], ["opt", 11, 1], ["left", 12, 1], ["down", 13, 1], ["right", 14, 1]] as const) add(name, col, 4, wide, name === " " ? dark : deep);
  [0, 1, 2].forEach((r) => add(`side${r}`, 15.1, r, 0.9, deep));
  const word = ["S", "H", "O", "P", " ", "F", "L", "O", "W", "enter"];
  return {
    root, length: 8, rest: 1.5, view: { y: 0.14, r: 1.06, yaw: -0.3, pitch: 0.72 },
    play(t) {
      glow.uniforms.time.value = t * 2;
      for (const key of keys) {
        const wave = Math.sin((t - 0.4) * 6 - (key.x + 1) * 4.5 - key.z * 2) * during(t, 0.4, 2.9, 0.4);
        let down = wave * 0.5 + (wave !== 0 ? 0.4 * during(t, 0.4, 2.9, 0.4) : 0);
        word.forEach((c, i) => {
          if (c === key.text) down += bump(t, 3.3 + i * 0.36, 3.56 + i * 0.36) * 1.1;
        });
        key.cap.position.y = 0.115 - down * 0.032;
      }
      deck.rotation.z = Math.sin(t * 0.8) * 0.02;
    },
  };
}

/** Opens like a book, lights up, and shows itself off from the side. */
export function laptop(): Act {
  const root = new THREE.Group();
  const it = group(root);
  const alloy = metal("#c4c7ce", 0.34);
  const base = group(it, [0, 0.045, 0]);
  put(base, box(1.62, 0.055, 1.1, 0.027, 6), alloy);
  put(base, new THREE.PlaneGeometry(1.42, 0.5), paint("#17181b", { roughness: 0.7 }), [0, 0.0282, -0.2], [-Math.PI / 2, 0, 0]);
  const keys = new Crowd(base, box(0.092, 0.014, 0.082, 0.006, 2), paint("#26272c", { roughness: 0.6 }), 70);
  for (let i = 0; i < 70; i++) keys.set(i, [((i % 14) - 6.5) * 0.1, 0.033, -0.4 + Math.floor(i / 14) * 0.1]);
  keys.done();
  put(base, box(0.62, 0.004, 0.36, 0.002), metal("#b4b7be", 0.26), [0, 0.0275, 0.29]);
  const lid = group(it, [0, 0.074, -0.53]);
  put(lid, box(1.62, 1.08, 0.032, 0.016, 4), alloy, [0, 0.545, -0.004]);
  put(lid, new THREE.PlaneGeometry(1.57, 1.03), paint("#070709", { roughness: 0.1, clearcoat: 1 }), [0, 0.548, 0.0125]);
  const picture = film("aurora", 1.6);
  put(lid, new THREE.PlaneGeometry(1.5, 0.94), picture.material, [0, 0.555, 0.0135]);
  return {
    root, length: 9, rest: 4, view: { y: 0.52, r: 1.18, yaw: 0.35, pitch: 0.2 },
    play(t) {
      const open = ramp(t, 0.3, 1.8) * (1 - ramp(t, 7.6, 8.8));
      lid.rotation.x = Math.PI / 2 - open * (Math.PI / 2 + 0.3);
      picture.uniforms.on.value = ramp(t, 1.4, 2.3) * (1 - ramp(t, 7.4, 7.9));
      picture.uniforms.time.value = t * 1.5;
      it.rotation.y = Math.sin(ramp(t, 3, 7) * Math.PI * 2) * 0.55;
    },
  };
}

/** Lands on its bench, switches on and plays a sunrise. */
export function television(): Act {
  const root = new THREE.Group();
  const bench = group(root);
  const white = paint("#f7f6f4", { roughness: 0.4, clearcoat: 0.3 });
  for (const y of [0.1, 0.42]) put(bench, box(1.9, 0.04, 0.44, 0.01), white, [0, y, 0]);
  for (const x of [-0.93, -0.33, 0.33, 0.93]) put(bench, box(0.035, 0.32, 0.42, 0.008), white, [x, 0.26, 0]);
  for (const x of [-0.63, 0.63]) put(bench, box(0.56, 0.27, 0.02, 0.008), white, [x, 0.26, 0.2]);
  for (const x of [-0.85, 0.85]) for (const z of [-0.16, 0.16]) put(bench, rod(0.016, 0.09), metal("#c9a56a"), [x, 0.045, z]);
  put(bench, box(0.5, 0.05, 0.2, 0.01), paint("#1c1c20"), [0, 0.15, 0.05]);
  const set = group(root, [0, 0.44, 0]);
  const black = paint("#101013", { roughness: 0.25, clearcoat: 0.8 });
  put(set, box(1.72, 0.99, 0.045, 0.014), black, [0, 0.57, 0]);
  const picture = film("dawn", 1.78);
  put(set, new THREE.PlaneGeometry(1.67, 0.94), picture.material, [0, 0.572, 0.0235]);
  for (const x of [-0.55, 0.55]) put(set, box(0.05, 0.08, 0.26, 0.01), black, [x, 0.04, 0]);
  const bar = put(bench, box(0.95, 0.055, 0.09, 0.02), paint("#1a1a1e", { roughness: 0.8 }), [0, 0.468, 0.15]);
  return {
    root, length: 9.5, rest: 4.5, view: { y: 0.78, r: 1.22, yaw: -0.28, pitch: 0.06 },
    play(t) {
      const on = ramp(t, 1, 1.9) * (1 - ramp(t, 8.5, 9.1));
      picture.uniforms.on.value = on;
      picture.uniforms.time.value = t * 1.4 + 2;
      const kick = Math.exp(-((t * 1.6) % 1) * 5) * during(t, 2, 8.4);
      bar.scale.y = 1 + kick * 0.1;
      set.rotation.x = -bump(t, 0.95, 1.3) * 0.01;
    },
  };
}
