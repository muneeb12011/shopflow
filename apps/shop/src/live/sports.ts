import * as THREE from "three";
import { box, bump, clamp, draw, during, fall, group, lerp, metal, paint, pipe, pop, press, put, ramp, rod, seed, Specks, Strip, turned, wood, type Act } from "./kit";

const p2 = new THREE.Vector3();

/** Goes up overhead, comes down hard, flattens, throws up dust. Then again. */
export function slamBall(): Act {
  const root = new THREE.Group();
  const grip = draw(1024, 512, (ctx) => {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, 1024, 512);
    ctx.strokeStyle = "#202020";
    ctx.lineWidth = 5;
    for (let y = 0; y <= 512; y += 21) for (let x = 0; x < 1024; x += 37) {
      const o = (y / 21) % 2 ? 18 : 0;
      ctx.beginPath();
      for (let k = 0; k <= 6; k++) ctx.lineTo(x + o + Math.cos(k * 1.047 + 0.52) * 17, y + Math.sin(k * 1.047 + 0.52) * 14);
      ctx.stroke();
    }
  }, false);
  const print = draw(1024, 512, (ctx) => {
    ctx.fillStyle = "#2b2b2f";
    ctx.fillRect(0, 0, 1024, 512);
    ctx.fillStyle = "#f6b71c";
    ctx.font = "900 92px system-ui, sans-serif";
    ctx.textAlign = "center";
    for (const x of [256, 768]) {
      ctx.fillText("10 KG", x, 270);
      ctx.fillRect(x - 130, 296, 260, 12);
    }
  });
  const ball = group(root);
  put(ball, new THREE.SphereGeometry(0.4, 96, 64), paint("#ffffff", { map: print, bumpMap: grip, bumpScale: 5, roughness: 0.62 }));
  const dust = new Specks(150, "#fff6e4");
  root.add(dust.points);
  const chips = [...Array(16)].map((_, i) => put(root, new THREE.IcosahedronGeometry(0.018 + seed(i) * 0.014), paint("#d9efc9", { roughness: 1 })));
  const hits = [1.75, 4.45];
  return {
    root, length: 7, rest: 2.1, view: { y: 0.92, r: 1.32, yaw: 0, pitch: 0.12 },
    play(t) {
      let y = 0;
      let flat = 0;
          for (const hit of hits) {
        const up = ramp(t, hit - 1.35, hit - 0.35);
        if (t < hit) {
          const down = clamp((t - (hit - 0.24)) / 0.24, 0, 1);
          if (t > hit - 1.35) y = up * 1.24 * (1 - down * down);
          if (t > hit - 1.35) break;
        } else {
          y = (Math.abs(Math.sin(clamp((t - hit) / 0.42, 0, 1) * Math.PI)) * 0.12 + Math.abs(Math.sin(clamp((t - hit - 0.42) / 0.24, 0, 1) * Math.PI)) * 0.03);
          flat = press(t, hit, 0.28) * 0.34;
        }
      }
      ball.scale.set(1 + flat * 0.42, 1 - flat, 1 + flat * 0.42);
      ball.position.y = 0.4 * (1 - flat) + y;
      const back = Math.sin(Math.min(1, y) * 1.2) * 0.35;
      ball.rotation.x = -back;
      for (let i = 0; i < 150; i++) {
        const hit = hits[i % 2];
        const age = t - hit;
        const far = 0.36 + (1 - Math.exp(-age * 3.6)) * (0.5 + seed(i) * 0.6);
        const a = seed(i + 5) * Math.PI * 2;
        dust.set(i, Math.cos(a) * far, 0.03 + seed(i + 8) * 0.22 * (1 - Math.exp(-age * 2)), Math.sin(a) * far, 0.12 + age * 0.22, age > 0 ? 0.42 * (1 - ramp(age, 0.1, 1.5)) : 0);
      }
      dust.done();
      chips.forEach((chip, i) => {
        const age = t - hits[i % 2];
        const a = i * 2.4;
        const v = 1.2 + seed(i) * 1.6;
        const h = v * age - 4.4 * age * age;
        chip.visible = age > 0 && h > 0;
        chip.position.set(Math.cos(a) * (0.4 + age * 0.9), h, Math.sin(a) * (0.4 + age * 0.9));
        chip.rotation.set(age * 9, age * 7, 0);
      });
    },
  };
}

/** Rolls out along the floor, lies flat, and rolls itself up again. */
export function mat(): Act {
  const root = new THREE.Group();
  const lines = draw(256, 1024, (ctx) => {
    ctx.fillStyle = "#1b7f72";
    ctx.fillRect(0, 0, 256, 1024);
    for (let i = 0; i < 5200; i++) {
      ctx.fillStyle = seed(i) > 0.5 ? "rgba(255,255,255,.07)" : "rgba(0,0,0,.09)";
      ctx.fillRect(seed(i + 1.3) * 256, seed(i + 2.7) * 1024, 3, 3);
    }
    ctx.strokeStyle = "rgba(226,247,210,.85)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(128, 60);
    ctx.lineTo(128, 964);
    ctx.moveTo(40, 512);
    ctx.lineTo(216, 512);
    ctx.stroke();
    for (const y of [300, 724]) {
      ctx.beginPath();
      ctx.arc(128, y, 54, 0, 7);
      ctx.stroke();
    }
  });
  const L = 2.5;
  const pitch = 0.034;
  const strip = new Strip(0.92, 0.024, 420, paint("#ffffff", { map: lines, roughness: 0.9, side: THREE.DoubleSide }));
  const holder = group(root, [-L / 2, 0.013, 0]);
  holder.rotation.y = Math.PI / 2;
  holder.add(strip.mesh);
  let was = "";
  return {
    root, length: 8, rest: 2.2, view: { y: 0.16, r: 1.36, yaw: -0.5, pitch: 0.42 },
    play(t) {
      const out = ramp(t, 0.5, 3.2) * (1 - ramp(t, 5, 7.5));
      const flat = lerp(0.02, L, out);
      const left = L - flat;
      const core = 0.03;
      const R = Math.sqrt((left * pitch) / Math.PI + core * core);
      const tail = bump(t, 2.9, 3.7) * 0.07;
      const now = `${flat.toFixed(5)} ${tail.toFixed(5)}`;
      if (now !== was) strip.bend((s) => {
        const d = s * L;
        if (d <= flat) return [Math.max(0, tail * ramp(d, L - 0.5, L)), d];
        const e = d - flat;
        const r = Math.sqrt(Math.max(0, left - e) * (pitch / Math.PI) + core * core);
        const a = ((Math.PI * 2) / pitch) * (R - r);
        return [R - r * Math.cos(a), flat + r * Math.sin(a)];
      });
      was = now;
      // The roll is centred when rolled up, and so is the mat when it is flat.
      holder.position.x = -flat / 2 - R * 0.2;
    },
  };
}

/** Two on the floor, two doing curls, then a clank. */
export function dumbbells(): Act {
  const root = new THREE.Group();
  const rubber = paint("#232327", { roughness: 0.62, clearcoat: 0.15 });
  const chrome = metal("#e6e9ee", 0.12);
  const knurl = metal("#c8ccd2", 0.38);
  const plate = draw(128, 128, (ctx) => {
    ctx.fillStyle = "#232327";
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = "#f2f2f2";
    ctx.font = "800 44px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("5", 64, 62);
    ctx.font = "700 26px system-ui, sans-serif";
    ctx.fillText("KG", 64, 92);
  });
  const make = () => {
    const bell = group(root);
    for (const s of [1, -1]) {
      const head = group(bell, [s * 0.34, 0, 0]);
      const hex = turned([[0, -0.13], [0.15, -0.13], [0.185, -0.1], [0.185, 0.1], [0.15, 0.13], [0, 0.13]], 6).toNonIndexed();
      hex.computeVertexNormals();
      put(head, hex, rubber, [0, 0, 0], [0, 0, Math.PI / 2]);
      put(head, new THREE.CircleGeometry(0.1, 40), paint("#ffffff", { map: plate, roughness: 0.6 }), [s * 0.1305, 0, 0], [0, (s * Math.PI) / 2, 0]);
      put(bell, new THREE.CylinderGeometry(0.045, 0.045, 0.05, 32), chrome, [s * 0.2, 0, 0], [0, 0, Math.PI / 2]);
    }
    put(bell, turned([[0.028, -0.18], [0.03, -0.12], [0.036, 0], [0.03, 0.12], [0.028, 0.18]], 32), knurl, [0, 0, 0], [0, 0, Math.PI / 2]);
    for (let i = -5; i <= 5; i++) put(bell, new THREE.TorusGeometry(0.0345 - Math.abs(i) * 0.0007, 0.0022, 6, 28), chrome, [i * 0.02, 0, 0], [0, Math.PI / 2, 0]);
    return bell;
  };
  const [a, b, left, right] = [make(), make(), make(), make()];
  const low = 0.16;
  a.position.set(-0.52, low, -0.46);
  b.position.set(0.52, low, -0.5);
  a.rotation.set(0, 0.12, 0);
  b.rotation.set(0, -0.16, 0);
  const flash = new Specks(24, "#ffffff", true);
  root.add(flash.points);
  return {
    root, length: 8, rest: 2, view: { y: 0.6, r: 1.3, yaw: 0.2, pitch: 0.16 },
    play(t) {
      const lift = ramp(t, 0.2, 1) * (1 - ramp(t, 6.9, 7.7));
      const curl = (phase: number) => (0.5 - 0.5 * Math.cos((clamp(t, 1, 5) - 1) * Math.PI * 1 + phase)) * lift;
      const meet = bump(t, 5.4, 6.4);
      [left, right].forEach((bell, i) => {
        const s = i ? 1 : -1;
        const c = curl(i ? Math.PI : 0) * (1 - ramp(t, 5, 5.4));
        const arm = lerp(-0.5, 1.5, c);
        bell.position.set(s * lerp(0.5, 0.5 - meet * 0.02, lift), lerp(low, 0.72 + Math.sin(arm) * 0.36 + ramp(t, 5, 5.5) * 0.3 * lift, lift), 0.3 + lift * (Math.cos(arm) * 0.3 - 0.16));
        bell.rotation.set(-c * 1.9 * lift, s * -0.12 * (1 - lift), s * 0.06 * Math.sin(t * 6) * lift * 0.4);
        bell.position.x += s * (ramp(t, 5.1, 5.5) - ramp(t, 6.3, 6.9)) * 0.14 - s * bump(t, 5.55, 6.25) * 0.165;
      });
      for (let i = 0; i < 24; i++) {
        const age = t - 5.9;
        const g = i * 2.4;
        const far = (1 - Math.exp(-age * 7)) * (0.12 + seed(i) * 0.3);
        flash.set(i, Math.sin(g) * far * 0.3, (left.position.y + right.position.y) / 2 + Math.cos(g) * far, 0.34 + Math.sin(g) * far, 0.07, age > 0 ? 0.9 * (1 - ramp(age, 0, 0.45)) : 0);
      }
      flash.done();
    },
  };
}

/** Settles on a wooden head, clips on, and the wind shows how the vents work. */
export function helmet(): Act {
  const root = new THREE.Group();
  const ash = wood("#e0bd8d", "#a97c48");
  const head = group(root);
  put(head, turned([[0, 0], [0.24, 0], [0.24, 0.03], [0.09, 0.06], [0.085, 0.2], [0.11, 0.26], [0, 0.26]], 48), ash);
  const skull = put(head, new THREE.SphereGeometry(0.3, 56, 40), ash, [0, 0.56, 0.02]);
  skull.scale.set(0.86, 1.12, 1);
  const shell = group(root);
  const [ax, ay, az] = [0.35, 0.39, 0.47];
  const black = paint("#1a1b1f", { roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 });
  const red = paint("#e4262c", { roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 });
  const foam = paint("#3a3b41", { roughness: 0.95 });
  // One closed, curved piece of the shell. `side` runs ear to ear, `along` runs front to back.
  const piece = (edge: (s: number) => [number, number], from: number, to: number, material: THREE.Material, grow = 1) => {
    const [n, k] = [40, 6];
    const spots: number[] = [];
    const index: number[] = [];
    const ring = (k + 1) * 2;
    for (let i = 0; i <= n; i++) {
      const s = i / n;
      const along = lerp(from, to, s);
      const [a, b] = edge(s);
      for (let j = 0; j < ring; j++) {
        const outer = j <= k;
        const u = outer ? j / k : (ring - 1 - j) / k;
        const side = lerp(a, b, u);
        const round = outer ? 1 - 0.05 * Math.abs(u * 2 - 1) ** 4 : 0.86;
        const r = round * grow;
        spots.push(Math.sin(side) * Math.sin(along) * ax * r, Math.cos(side) * Math.sin(along) * ay * r, Math.cos(along) * az * r);
        if (i < n) {
          const q = i * ring + j;
          const e = i * ring + ((j + 1) % ring);
          index.push(q, e, q + ring, e, e + ring, q + ring);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    material.side = THREE.DoubleSide;
    return put(shell, g, material);
  };
  const ribs = 7;
  const reach = 1.42;
  for (let i = 0; i < ribs; i++) {
    const mid = (i / (ribs - 1) - 0.5) * 2 * reach;
    const half = reach / (ribs - 1);
    piece((s) => {
      const open = Math.sin(clamp((s - 0.16) / 0.62, 0, 1) * Math.PI) ** 0.7;
      const w = half * (1.06 - 0.36 * open);
      return [mid - w, mid + w];
    }, 0.16, Math.PI - 0.2, i === 3 ? red : black, i === 3 ? 1.015 : 1);
  }
  piece(() => [-reach - 0.24, reach + 0.24], 1.5, 1.68, black, 0.975);
  for (const s of [1, -1]) piece(() => (s > 0 ? [reach + 0.02, reach + 0.3] : [-reach - 0.3, -reach - 0.02]), 0.34, Math.PI - 0.36, black, 1.01);
  piece(() => [-1.3, 1.3], 0.5, 0.62, foam, 0.9);
  const strap = paint("#141417", { roughness: 0.9 });
  const straps = [1, -1].map((s) => {
    const g = group(shell);
    put(g, pipe([[s * 0.3, 0.02, 0.2], [s * 0.285, -0.16, 0.1], [s * 0.2, -0.34, 0.1], [0, -0.42, 0.13]], 0.01), strap);
    put(g, pipe([[s * 0.3, 0.02, -0.16], [s * 0.29, -0.12, 0], [s * 0.285, -0.16, 0.1]], 0.01), strap);
    return g;
  });
  put(shell, box(0.08, 0.035, 0.022, 0.01), red, [0, -0.42, 0.135]);
  const wind = new Specks(260, "#ffffff");
  root.add(wind.points);
  return {
    root, length: 9, rest: 5, view: { y: 0.6, r: 0.94, yaw: 0.75, pitch: 0.16 },
    play(t) {
      const up = fall(t, 0.2, 1.1, 1.1) + ramp(t, 8, 8.8) * 1.1;
      shell.position.set(0, 0.62 + up, 0.0);
      shell.rotation.set(up * 0.3 - 0.06, up * 1.5, up * 0.2);
      straps.forEach((s, i) => (s.rotation.x = Math.sin(t * 6 + i) * 0.03 * during(t, 2.2, 7.8)));
      head.rotation.x = press(t, 0.86, 0.5) * 0.03;
      const blow = during(t, 2, 7.7, 0.8);
      for (let i = 0; i < 260; i++) {
        const line = i % 13;
        const p = (t * 0.62 + seed(line) + Math.floor(i / 13) * 0.012) % 1;
        const z = lerp(1.15, -1.25, p);
        const side = ((line % 7) / 6 - 0.5) * 1.9;
        const row = line < 7 ? 1 : 0.84;
        const over = Math.sqrt(Math.max(0, 1 - (z / 0.62) ** 2));
        const calm = 0.18 + 0.82 * over;
        const wave = Math.sin(p * 14 + line) * 0.03 * ramp(p, 0.6, 1);
        const lift = (ay + 0.07) * row * calm;
        wind.set(i, Math.sin(side) * (ax + 0.06) * row * (0.6 + 0.4 * over), 0.62 + Math.cos(side) * lift + wave, z, 0.045 * (0.35 + 0.65 * (Math.floor(i / 13) / 20)), blow * 0.75 * Math.sin(p * Math.PI) * (Math.floor(i / 13) / 20));
      }
      wind.done();
    },
  };
}

/** Poles cross, the canvas rises, pegs go in, the door opens and a lamp comes on. */
export function tent(): Act {
  const root = new THREE.Group();
  const H = 1.02;
  const half = 0.86;
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  const canvas = paint("#ff8a1e", { roughness: 0.75, side: THREE.DoubleSide, sheen: 0.4, emissive: "#ff9a3a", emissiveIntensity: 0 });
  const lower = paint("#e2620c", { roughness: 0.75, side: THREE.DoubleSide, emissive: "#ff7a1a", emissiveIntensity: 0 });
  put(root, box(half * 2, 0.02, half * 2, 0.008), paint("#33424d", { roughness: 0.9 }), [0, 0.01, 0]);
  const edge = (k: number, s: number, up: number, out: THREE.Vector3) => {
    const a = (s * Math.PI) / 2;
    const r = half * Math.cos(a) ** 0.85;
    return out.set(corners[k][0] * r, 0.02 + Math.sin(a) * H * up, corners[k][1] * r);
  };
  const p = new THREE.Vector3();
  const q = new THREE.Vector3();
    const isDoor = (s: number, x: number) => s < 0.6 && Math.abs(x - 0.5) < 0.24 * Math.sqrt(Math.max(0, 1 - (s / 0.62) ** 2.4));
  const point = (k: number, s: number, x: number, up: number, out: THREE.Vector3) => {
    edge(k, s, up, p);
    edge((k + 1) % 4, s, up, q);
    out.lerpVectors(p, q, x);
    // Cloth between the poles pulls in a little.
    const sag = Math.sin(x * Math.PI) * Math.sin(s * Math.PI) * 0.055 * (1 + (1 - up) * 2);
    out.x *= 1 - sag;
    out.z *= 1 - sag;
    out.y -= sag * 0.2 * up;
    return out;
  };
  const sides = [0, 1, 2, 3].flatMap((k) => [canvas, lower].map((material, part) => {
    // The side with the door is cut finer.
    const n = k ? 14 : 48;
    const w = n;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array((n + 1) * (w + 1) * 3), 3));
    // Where each point sits on the pitched tent, how high it goes and how far the cloth sags there.
    const rest = new Float32Array((n + 1) * (w + 1) * 4);
    for (let i = 0; i <= n; i++) for (let j = 0; j <= w; j++) {
      const [s, x] = [i / n, j / w];
      edge(k, s, 1, p);
      edge((k + 1) % 4, s, 1, q);
      p.lerp(q, x);
      rest.set([p.x, p.y - 0.02, p.z, Math.sin(x * Math.PI) * Math.sin(s * Math.PI) * 0.055], (i * (w + 1) + j) * 4);
    }
    const index: number[] = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < w; j++) {
      const low = i < n / 5 ? 1 : 0;
      if (low !== part || (k === 0 && isDoor((i + 0.5) / n, (j + 0.5) / w))) continue;
      const c = i * (w + 1) + j;
      index.push(c, c + 1, c + w + 1, c + 1, c + w + 2, c + w + 1);
    }
    g.setIndex(index);
    const mesh = put(root, g, material);
    mesh.frustumCulled = false;
    return { g, k, rest, wide: w + 1 };
  }));
  const flap = new THREE.PlaneGeometry(1, 1, 24, 20);
  put(root, flap, paint("#ffb257", { roughness: 0.75, side: THREE.DoubleSide })).frustumCulled = false;
  const arch: [number, number, number][] = [];
  for (let i = 0; i <= 40; i++) {
    const s = (1 - Math.abs(i / 20 - 1)) ** 0.55 * 0.605;
    const wide = 0.24 * Math.sqrt(Math.max(0, 1 - (s / 0.62) ** 2.4));
    point(0, s, 0.5 + (i < 20 ? -1 : 1) * wide * (i === 20 ? 0 : 1), 1, p2);
    arch.push([p2.x, p2.y + 0.004, p2.z + 0.008]);
  }
  const trim = put(root, pipe(arch, 0.011, 100), paint("#b8440a", { roughness: 0.7 }));
  const steel = paint("#2b2f36", { roughness: 0.35, metalness: 0.7 });
  const poles = [0, 1].map((k) => {
    const curve: [number, number, number][] = [];
    for (let i = 0; i <= 20; i++) {
      const s = i / 10;
      edge(s <= 1 ? k : k + 2, s <= 1 ? s : 2 - s, 1, p);
      curve.push([p.x * 1.012, p.y + 0.012, p.z * 1.012]);
    }
    return put(root, pipe(curve, 0.011, 90), steel);
  });
  const pegs = corners.map(([x, z]) => {
    const peg = group(root, [x * 1.13, 0, z * 1.13]);
    put(peg, rod(0.01, 0.16), metal("#ffd25a", 0.3), [0, 0.04, 0], [z * -0.35, 0, x * 0.35]);
    const rope = put(root, pipe([[x * half * 0.78, 0.42, z * half * 0.78], [x * 1.13, 0.05, z * 1.13]], 0.005, 8), paint("#fff3d6"));
    return { peg, rope };
  });
  let lastUp = -1;
  let lastDoor = "";
  const lamp = new Specks(3, "#ffb45a", true);
  root.add(lamp.points);
  return {
    root, length: 9.5, rest: 7, view: { y: 0.5, r: 1.3, yaw: -0.5, pitch: 0.2 },
    play(t) {
      const down = ramp(t, 8.5, 9.4);
      const grow = ramp(t, 0.2, 1.3) * (1 - down);
      const up = lerp(0.05, 1, pop(t, 1.2, 1.5)) * (1 - down * 0.95);
      poles.forEach((pole, i) => {
        const count = pole.geometry.index!.count;
        pole.geometry.setDrawRange(0, Math.floor((count * clamp(grow * 1.4 - i * 0.4, 0, 1)) / 72) * 72);
      });
      const moved = Math.abs(up - lastUp) > 0.0004;
      for (const { g, k, rest, wide } of sides) {
        const at = g.getAttribute("position") as THREE.BufferAttribute;
        const out = at.array as Float32Array;
        for (let v = 0, r = 0, o = 0; r < rest.length; v++, r += 4, o += 3) {
          const sag = rest[r + 3] * (3 - 2 * up);
          const flutter = Math.sin(t * 6 + (Math.floor(v / wide) / wide) * 17 + ((v % wide) / wide) * 11 + k) * 0.06 * rest[r + 3];
          const share = (1 - sag) * (1 + flutter);
          out[o] = rest[r] * share;
          out[o + 1] = 0.02 + (rest[r + 1] - sag * 0.2) * up;
          out[o + 2] = rest[r + 2] * share;
        }
        at.needsUpdate = true;
        // The breeze is too small to change how light falls on the cloth.
        if (moved) g.computeVertexNormals();
      }
      lastUp = up;
      trim.visible = Math.abs(up - 1) < 0.02;
      const open = ramp(t, 4, 5.3) * (1 - ramp(t, 7.7, 8.5));
      const at = flap.getAttribute("position") as THREE.BufferAttribute;
      const door = `${up.toFixed(4)} ${open.toFixed(4)}`;
      if (door !== lastDoor) for (let j = 0; j <= 20; j++) for (let i = 0; i <= 24; i++) {
        const s = (1 - j / 20) * 0.62;
        const wide = 0.26 * Math.sqrt(Math.max(0, 1 - (s / 0.64) ** 2.4));
        const u = i / 24;
        point(0, s, 0.5 - wide + wide * 2 * u * lerp(1, 0.14, open), up, p2);
        const fold = open * Math.sin(u * 26) * 0.02;
        at.setXYZ(j * 25 + i, p2.x, p2.y, p2.z * 1.006 + 0.004 + fold);
      }
      if (door !== lastDoor) {
        at.needsUpdate = true;
        flap.computeVertexNormals();
      }
      lastDoor = door;
      pegs.forEach(({ peg, rope }, i) => {
        const at = pop(t, 2.6 + i * 0.2, 0.6) * (1 - down);
        peg.position.y = (1 - at) * 0.4;
        peg.scale.setScalar(Math.max(0.001, Math.min(1, at * 2)));
        rope.visible = at > 0.8;
      });
      const glow = ramp(t, 5.2, 6) * (1 - ramp(t, 7.8, 8.4)) * (0.92 + Math.sin(t * 9) * 0.04);
      canvas.emissiveIntensity = lower.emissiveIntensity = glow * 0.42;
      lamp.set(0, 0, 0.32, 0.35, 1.2, glow * 0.4);
      lamp.set(1, 0, 0.3, 0.4, 0.3, glow * 0.9);
      lamp.set(2, 0, 0, 0, 0, 0);
      lamp.done();
    },
  };
}
