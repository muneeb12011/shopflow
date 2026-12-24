import * as THREE from "three";
import { box, bump, Crowd, draw, fabric, fall, glass, group, label, lerp, metal, paint, pipe, pop, press, put, ramp, rod, seed, Specks, turned, wood, type Act } from "./kit";

/** A can tips, water falls, and the leaves come up one after another. */
export function plant(): Act {
  const root = new THREE.Group();
  const pot = group(root);
  put(pot, turned([[0, 0], [0.24, 0], [0.262, 0.015], [0.27, 0.05], [0.345, 0.56], [0.352, 0.6], [0.345, 0.615], [0.325, 0.6], [0.315, 0.53], [0, 0.53]], 80), paint("#a4ead8", { roughness: 0.16, clearcoat: 0.9, clearcoatRoughness: 0.08 }));
  put(pot, new THREE.SphereGeometry(0.31, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2), paint("#4a3022", { roughness: 1 }), [0, 0.52, 0]).scale.y = 0.14;
  const grit = new Crowd(pot, new THREE.IcosahedronGeometry(0.018), paint("#6b4a36", { roughness: 1 }), 50);
  for (let i = 0; i < 50; i++) grit.set(i, [Math.cos(i * 2.4) * 0.29 * Math.sqrt(i / 50), 0.555 - (i / 50) * 0.02, Math.sin(i * 2.4) * 0.29 * Math.sqrt(i / 50)], 0.6 + seed(i));
  const blade = new THREE.ConeGeometry(0.09, 0.6, 14, 20);
  blade.translate(0, 0.3, 0);
  const at = blade.getAttribute("position");
  for (let i = 0; i < at.count; i++) {
    const s = at.getY(i) / 0.6;
    const fat = 0.75 + Math.sin(Math.min(1, s * 1.5) * Math.PI) * 0.55;
    at.setXYZ(i, at.getX(i) * fat, at.getY(i), at.getZ(i) * fat * 0.45 + s * s * -0.13);
  }
  blade.computeVertexNormals();
  const stripes = draw(64, 256, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, "#8c4a35");
    g.addColorStop(0.1, "#3f7a42");
    g.addColorStop(1, "#7fb35e");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 256);
    ctx.fillStyle = "#e9f5dd";
    for (let y = 14; y < 250; y += 11) for (let x = 0; x < 64; x += 9) if (seed(x * 3 + y) > 0.22) ctx.fillRect(x, y + seed(x + y) * 3, 7, 3);
  });
  const leaves = new Crowd(pot, blade, paint("#ffffff", { map: stripes, roughness: 0.42, clearcoat: 0.3 }), 30);
  const can = group(root);
  const tin = paint("#ff5a2a", { roughness: 0.25, clearcoat: 0.8 });
  put(can, turned([[0, -0.16], [0.17, -0.16], [0.18, -0.14], [0.155, 0.14], [0.145, 0.15], [0.135, 0.13], [0.13, 0.0], [0, 0]], 48), tin);
  put(can, pipe([[-0.15, -0.08, 0], [-0.27, -0.02, 0], [-0.36, 0.13, 0], [-0.42, 0.21, 0]], 0.022), tin);
  put(can, new THREE.CylinderGeometry(0.055, 0.025, 0.05, 28), tin, [-0.435, 0.225, 0], [0, 0, 0.8]);
  put(can, pipe([[0.15, 0.1, 0], [0.29, 0.12, 0], [0.31, -0.02, 0], [0.165, -0.1, 0]], 0.015), tin);
  const rain = new Crowd(root, new THREE.SphereGeometry(0.013, 10, 8), paint("#e4f6ff", { roughness: 0, clearcoat: 1 }), 70);
  return {
    root, length: 9.5, rest: 6.6, view: { y: 0.68, r: 1.02, yaw: 0.1, pitch: 0.16 },
    play(t) {
      const here = ramp(t, 0, 0.8) * (1 - ramp(t, 3, 3.9));
      const tip = ramp(t, 0.7, 1.2) * (1 - ramp(t, 2.6, 3.1));
      can.position.set(0.52 + (1 - here) * 1.3, 1.22 + (1 - here) * 0.3, 0.12);
      can.rotation.z = tip * 0.72;
      can.visible = here > 0.001;
      const nose = new THREE.Vector3(-0.45, 0.24, 0).applyEuler(can.rotation).add(can.position);
      for (let i = 0; i < 70; i++) {
        const born = 1.1 + (i / 70) * 1.55;
        const age = t - born;
        const x = nose.x - age * (0.12 + seed(i) * 0.22);
        const y = nose.y - age * 0.2 - age * age * 3;
        rain.set(i, [x, y, nose.z + (seed(i + 9) - 0.5) * 0.12 - age * 0.15], age > 0 && y > 0.56 ? [1, 1.7, 1] : 0);
      }
      rain.done();
      const sway = Math.sin(t * 1.5) * 0.02;
      for (let i = 0; i < 30; i++) {
        const share = i / 30;
        const a = i * 2.39996;
        const grown = lerp(0.24, 1, pop(t, 2 + share * 2.6, 1.3)) * (1 - ramp(t, 8.6, 9.4) * 0.76);
        const lean = 0.12 + (1 - share) * 1.02 + sway * (1 + seed(i));
        const size = grown * (0.98 - share * 0.22);
        dummyLeaf.rotation.set(0, a, 0);
        dummyLeaf.rotateX(lean);
        leaves.set(i, [Math.sin(a) * 0.09 * (1 - share), 0.54, Math.cos(a) * 0.09 * (1 - share)], [size, size, size], [dummyLeaf.rotation.x, dummyLeaf.rotation.y, dummyLeaf.rotation.z]);
      }
      leaves.done();
      pot.position.y = bump(t, 1.1, 2.6) * Math.abs(Math.sin(t * 22)) * 0.003;
    },
  };
}
const dummyLeaf = new THREE.Object3D();

/** A match goes along the row, three flames catch and glow, then a breath puts them out. */
export function candles(): Act {
  const root = new THREE.Group();
  const flame = new THREE.LatheGeometry([[0, 0], [0.02, 0.012], [0.032, 0.045], [0.03, 0.08], [0.018, 0.13], [0.006, 0.175], [0, 0.19]].map(([x, y]) => new THREE.Vector2(x, y)), 24);
  const fire = () => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { on: { value: 0 } },
    vertexShader: "varying float h; varying vec3 n, v; void main(){ h=position.y/.19; vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-p.xyz; gl_Position=projectionMatrix*p; }",
    fragmentShader: "varying float h; varying vec3 n, v; uniform float on; void main(){ float f=abs(dot(normalize(n),normalize(v))); vec3 c=mix(vec3(.25,.4,1.),mix(vec3(1.,.93,.65),vec3(1.,.5,.1),smoothstep(.35,1.,h)),smoothstep(.0,.22,h)); gl_FragColor=vec4(c*1.9,on*pow(f,1.2)); }",
  });
  const jars = ([[-0.62, 0.05, 0.86], [0.02, 0.12, 1], [0.64, 0.02, 0.76]] as const).map(([x, z, s], i) => {
    const jar = group(root, [x, 0, z]);
    jar.scale.setScalar(s);
    put(jar, turned([[0, 0], [0.24, 0], [0.265, 0.02], [0.268, 0.05], [0.268, 0.6], [0.26, 0.61], [0.25, 0.6], [0.25, 0.05], [0, 0.04]], 64), glass("#a9561b", { thickness: 0.05 }));
    const wax = paint("#ffe9c9", { roughness: 0.5, emissive: "#ff9a3c", emissiveIntensity: 0 });
    put(jar, turned([[0, 0.045], [0.245, 0.045], [0.245, 0.43], [0.23, 0.425], [0.06, 0.42], [0, 0.415]], 48), wax);
    put(jar, rod(0.006, 0.07, 0.006, 8), paint("#2a211c", { roughness: 1 }), [0, 0.45, 0]);
    const print = label(0.36, 0.3, "#fbf3e6", "#3b2a1e", [["shopflow", 0.15, 0.32], [["FIG", "EMBER", "CEDAR"][i], 0.17, 0.56], ["40 hours", 0.09, 0.78]]);
    put(jar, new THREE.CylinderGeometry(0.2705, 0.2705, 0.29, 48, 1, true, -0.67, 1.34), print.material, [0, 0.27, 0]);
    print.geometry.dispose();
    const material = fire();
    const light = put(jar, flame, material, [0, 0.46, 0]);
    return { x, z, s, wax, material, light };
  });
  const halo = new Specks(9, "#ffb45a", true);
  const smoke = new Specks(66, "#fff4ea");
  root.add(halo.points, smoke.points);
  const match = group(root);
  put(match, box(0.02, 0.5, 0.02, 0.003), paint("#e3bd86", { roughness: 0.8 }), [0, -0.25, 0]);
  put(match, new THREE.SphereGeometry(0.022, 16, 12), paint("#5a1d14", { roughness: 0.9 }));
  const spark = fire();
  const tiny = put(match, flame, spark);
  const lit = [1.4, 2.2, 3];
  return {
    root, length: 9.5, rest: 5, view: { y: 0.5, r: 1.06, yaw: 0.12, pitch: 0.16 },
    play(t) {
      const enter = ramp(t, 0.2, 1);
      const leave = ramp(t, 3.3, 4.1);
      const along = ramp(t, 1.5, 2.1) + ramp(t, 2.3, 2.9);
      const i = Math.min(1, Math.floor(along));
      const f = along - i;
      const tip = jars.map((j) => new THREE.Vector3(j.x + 0.03, 0.52 * j.s, j.z));
      match.position.copy(tip[i]).lerp(tip[i + 1], f);
      match.position.y += Math.sin(f * Math.PI) * 0.3 + (1 - enter) * 0.9 + leave * 0.8;
      match.position.x += (1 - enter) * -0.5 + leave * 0.7;
      match.rotation.z = 2.35 + Math.sin(f * Math.PI) * 0.15;
      match.visible = enter > 0 && leave < 1;
      tiny.rotation.z = -match.rotation.z;
      tiny.scale.setScalar(0.7);
      spark.uniforms.on.value = enter * (1 - leave);
      jars.forEach((jar, k) => {
        const out = 7.6 + k * 0.16;
        const on = pop(t, lit[k], 0.6) * (1 - ramp(t, out, out + 0.2));
        const wind = ramp(t, 7.2, 7.7) * on;
        const flick = 1 + Math.sin(t * 13 + k * 5) * 0.05 + Math.sin(t * 23 + k) * 0.04;
        jar.light.scale.set(on * 1.5, on * 1.7 * flick * (1 - wind * 0.45), on * 1.5);
        jar.light.rotation.z = Math.sin(t * 3.1 + k * 2) * 0.05 - wind * 1;
        jar.material.uniforms.on.value = Math.min(1, on);
        jar.wax.emissiveIntensity = on * 0.75 * flick;
        halo.set(k, jar.x, 0.56 * jar.s, jar.z, 1.05 * jar.s * flick, on * 0.4);
        halo.set(k + 3, jar.x, 0.5 * jar.s, jar.z, 0.42 * jar.s, on * 0.55);
        halo.set(k + 6, 0, 0, 0, 0, 0);
        for (let n = 0; n < 22; n++) {
          const age = t - out - 0.1 - n * 0.045;
          smoke.set(k * 22 + n, jar.x + Math.sin(age * 5 + k) * 0.05 * age + age * 0.05, (0.5 * jar.s) + age * 0.52, jar.z, 0.05 + age * 0.12, age > 0 ? 0.3 * (1 - age / 1.5) : 0);
        }
      });
      halo.done();
      smoke.done();
    },
  };
}

/** Seven frames fly to the wall, swing on their nails and settle straight. */
export function gallery(): Act {
  const root = new THREE.Group();
  put(root, box(2.35, 1.95, 0.06, 0.02), paint("#fffaf0", { roughness: 0.95 }), [0, 0.98, -0.05]);
  const ink = ["#0b6b4a", "#ff4314", "#1f45d8", "#f6b71c", "#8a1540", "#f9a6c3", "#3a0518"];
  const art = (k: number, w: number, h: number) => draw(256, Math.round((256 * h) / w), (ctx) => {
    const H = ctx.canvas.height;
    ctx.fillStyle = "#fffdf7";
    ctx.fillRect(0, 0, 256, H);
    ctx.save();
    ctx.beginPath();
    ctx.rect(26, 26, 204, H - 52);
    ctx.clip();
    if (k === 0 || k === 4) {
      ctx.fillStyle = k ? "#fbe3ea" : "#dff0e2";
      ctx.fillRect(0, 0, 256, H);
      for (let i = 0; i < 9; i++) {
        ctx.save();
        ctx.translate(128 + (seed(i + k) - 0.5) * 60, H * 0.98);
        ctx.rotate((i - 4) * 0.27);
        ctx.fillStyle = i % 2 ? ink[k] : k ? "#c9486f" : "#4c9a5c";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(-46, -H * 0.3, -22, -H * 0.62, 0, -H * 0.76);
        ctx.bezierCurveTo(22, -H * 0.62, 46, -H * 0.3, 0, 0);
        ctx.fill();
        ctx.restore();
      }
    } else if (k === 1 || k === 5) {
      ctx.fillStyle = k === 1 ? "#ffe9d6" : "#fff0f5";
      ctx.fillRect(0, 0, 256, H);
      ctx.fillStyle = ink[k === 1 ? 1 : 6];
      ctx.beginPath();
      ctx.arc(128, H * 0.42, 58, 0, 7);
      ctx.fill();
      ctx.fillStyle = ink[k === 1 ? 6 : 5];
      ctx.fillRect(0, H * 0.62, 256, H);
    } else if (k === 2) {
      for (let y = 0; y < H; y += 26) {
        ctx.strokeStyle = ink[(y / 26) % 2 ? 2 : 3];
        ctx.lineWidth = 12;
        ctx.beginPath();
        for (let x = 0; x <= 256; x += 8) ctx.lineTo(x, y + Math.sin(x * 0.05) * 14);
        ctx.stroke();
      }
    } else {
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = ink[(i * 5) % 7];
        ctx.fillRect(26 + (i % 6) * 34, 26 + Math.floor(i / 6) * ((H - 52) / 4), 34, (H - 52) / 4);
      }
    }
    ctx.restore();
  });
  const oak = wood("#c99a63", "#7a4d25");
  const black = paint("#1b1a1c", { roughness: 0.4 });
  const white = paint("#ffffff", { roughness: 0.4 });
  const spots: [number, number, number, number][] = [[-0.72, 1.35, 0.52, 0.7], [-0.13, 1.5, 0.46, 0.42], [0.62, 1.38, 0.78, 0.6], [-0.78, 0.55, 0.62, 0.5], [-0.1, 0.72, 0.5, 0.72], [0.46, 0.62, 0.42, 0.52], [0.9, 0.62, 0.34, 0.44]];
  const frames = spots.map(([x, y, w, h], k) => {
    const pivot = group(root, [x, y + h / 2 - 0.03, 0]);
    const frame = group(pivot, [0, -h / 2 + 0.03, 0.03]);
    const edge = [oak, black, white][k % 3];
    put(frame, box(w, 0.035, 0.05, 0.006), edge, [0, h / 2 - 0.0175, 0]);
    put(frame, box(w, 0.035, 0.05, 0.006), edge, [0, -h / 2 + 0.0175, 0]);
    put(frame, box(0.035, h, 0.05, 0.006), edge, [w / 2 - 0.0175, 0, 0]);
    put(frame, box(0.035, h, 0.05, 0.006), edge, [-w / 2 + 0.0175, 0, 0]);
    put(frame, new THREE.PlaneGeometry(w - 0.06, h - 0.06), paint("#ffffff", { map: art(k, w, h), roughness: 0.35, clearcoat: 0.9, clearcoatRoughness: 0.05 }), [0, 0, 0.004]);
    put(root, rod(0.008, 0.05, 0.008, 10), metal(), [x, y + h / 2 - 0.02, 0.02], [Math.PI / 2, 0, 0]);
    return { pivot, x, y: y + h / 2 - 0.03, side: k % 2 ? 1 : -1 };
  });
  return {
    root, length: 9, rest: 7, view: { y: 0.98, r: 1.32, yaw: 0.28, pitch: 0.04 },
    play(t) {
      frames.forEach(({ pivot, x, y, side }, k) => {
        const start = 0.3 + k * 0.45;
        const come = ramp(t, start, start + 0.8) * (1 - ramp(t, 8.2 + k * 0.05, 8.7 + k * 0.05));
        const hung = Math.max(0, t - start - 0.7);
        pivot.position.set(x + (1 - come) * side * 1.1, y + (1 - come) * 0.5, (1 - come) * 1.6);
        pivot.rotation.z = side * 0.32 * Math.exp(-hung * 1.7) * Math.cos(hung * 7);
        pivot.rotation.y = (1 - come) * side * 1.4;
        pivot.scale.setScalar(Math.max(0.001, Math.min(1, come * 2.5)));
      });
    },
  };
}

/** The duvet is thrown over, floats down and wrinkles; pillows get plumped on top. */
export function bed(): Act {
  const root = new THREE.Group();
  const oak = wood("#c7975f", "#74481f", [2, 1]);
  put(root, box(1.5, 0.2, 1.9, 0.02), oak, [0, 0.16, 0]);
  put(root, box(1.56, 0.78, 0.08, 0.03), fabric("#d9cdbb"), [0, 0.45, -0.97]);
  for (const x of [-0.68, 0.68]) for (const z of [-0.85, 0.85]) put(root, box(0.07, 0.08, 0.07, 0.01), oak, [x, 0.04, z]);
  put(root, box(1.42, 0.24, 1.82, 0.08, 8), paint("#fdfbf6", { roughness: 0.9 }), [0, 0.36, 0]);
  const cols = 52;
  const rows = 52;
  let settled = false;
  const sheet = new THREE.PlaneGeometry(1, 1, cols, rows);
  const linen = put(root, sheet, fabric("#f3eee4"));
  (linen.material as THREE.MeshPhysicalMaterial).side = THREE.DoubleSide;
  linen.frustumCulled = false;
  const cushion = (w: number, h: number, color: string) => {
    const g = new THREE.SphereGeometry(1, 40, 28);
    const at = g.getAttribute("position");
    for (let i = 0; i < at.count; i++) {
      const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
      const sq = (v: number) => Math.sign(v) * Math.abs(v) ** 0.5;
      const edge = 1 - Math.max(Math.abs(sq(x)), Math.abs(sq(z))) ** 5 * 0.55;
      at.setXYZ(i, (sq(x) * w) / 2, y * 0.1 * edge, (sq(z) * h) / 2);
    }
    g.computeVertexNormals();
    return put(root, g, fabric(color));
  };
  const pillows = [
    { mesh: cushion(0.62, 0.42, "#ffffff"), at: [-0.35, 0.66, -0.72], lean: 0.95 },
    { mesh: cushion(0.62, 0.42, "#ffffff"), at: [0.35, 0.66, -0.72], lean: 0.95 },
    { mesh: cushion(0.44, 0.4, "#d8b594"), at: [-0.22, 0.66, -0.5], lean: 0.9 },
    { mesh: cushion(0.44, 0.4, "#9fa6ad"), at: [0.26, 0.65, -0.48], lean: 0.85 },
  ];
  return {
    root, length: 9, rest: 7, view: { y: 0.5, r: 1.36, yaw: 0.62, pitch: 0.34 },
    play(t) {
      const thrown = ramp(t, 0.3, 1.6) * (1 - ramp(t, 8, 8.9));
      const air = bump(t, 0.4, 2.7);
      const calm = ramp(t, 1.3, 3);
      const at = sheet.getAttribute("position") as THREE.BufferAttribute;
      // Once it lies flat there is nothing left to work out.
      const flatNow = t > 3 && t < 8;
      for (let j = 0; j <= rows && !(flatNow && settled); j++) {
        const v = j / rows; // 0 at the pillows
        for (let i = 0; i <= cols; i++) {
          const u = i / cols - 0.5;
          const flat = u * 2.06;
          const over = Math.max(0, Math.abs(flat) - 0.72);
          const foot = Math.max(0, lerp(-0.45, 1.26, v) - 0.92);
          let x = Math.sign(flat) * (Math.min(Math.abs(flat), 0.72) + Math.min(0.045, over) + Math.sin(v * 26 + Math.sign(u)) * 0.014 * ramp(over, 0.04, 0.3));
          let y = 0.5 - Math.max(over, foot * 0.9) + 0.035 * (1 - Math.min(1, over * 12));
          let z = Math.min(lerp(-0.45, 1.26, v), 0.92 + Math.min(0.045, foot) + Math.sin(u * 30) * 0.013 * ramp(foot, 0.04, 0.25));
          const top = (1 - ramp(over, 0, 0.06)) * (1 - ramp(foot, 0, 0.06));
          y += top * (0.012 * Math.sin(u * 17 + v * 9) + 0.01 * Math.sin(v * 31 - u * 12) + 0.008 * Math.sin(u * 43 + v * 21));
          // While it is in the air it spreads out flat and ripples.
          const wave = Math.sin(v * 9 - t * 7 + u * 2) * 0.09 * (1 - calm) * (0.3 + v);
          const lift = air * (0.42 * Math.sin((u + 0.5) * Math.PI) * Math.sin(Math.min(1, v * 0.9 + 0.12) * Math.PI) + 0.22);
          y = lerp(y, 0.62 + (1 - v) * 0.15, Math.min(1, air * 0.85)) + lift + wave;
          x = lerp(x, flat * 0.94, Math.min(1, air));
          // It starts gathered at the foot of the bed.
          const pile = 1 - thrown;
          z = lerp(z, 0.95 + Math.sin(v * 40) * 0.05, pile);
          y = lerp(y, 0.52 + (0.06 + 0.06 * Math.sin(v * 40)) * (1 - Math.abs(u) * 0.6) - over * 0.8, pile * (1 - Math.min(1, air)));
          at.setXYZ(j * (cols + 1) + i, x, y, z);
        }
      }
      if (!(flatNow && settled)) {
        at.needsUpdate = true;
        sheet.computeVertexNormals();
      }
      settled = flatNow;
      pillows.forEach(({ mesh, at: [x, y, z], lean }, k) => {
        const start = 2.7 + k * 0.5;
        const away = ramp(t, 7.7, 8.5);
        const h = fall(t, start, 0.9, 1.3) + away * 1.3;
        const soft = press(t, start + 0.54, 0.7) * 0.28;
        mesh.visible = t > start && away < 1;
        mesh.position.set(x, y + h, z);
        mesh.rotation.set(lean + h * 0.7, 0, h * (k % 2 ? 0.8 : -0.8));
        mesh.scale.set(1 + soft * 0.3, 1.1 - soft, 1 + soft * 0.3);
      });
    },
  };
}
