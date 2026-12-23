import * as THREE from "three";
import { box, bump, Crowd, during, fall, group, lerp, metal, paint, pipe, pop, press, put, ramp, rod, seed, Specks, turned, velvet, wood, type Act, type V3 } from "./kit";

/** Soft block that can be squashed from the top. */
const squash = (mesh: THREE.Object3D, amount: number) => mesh.scale.set(1 + amount * 0.12, 1 - amount, 1 + amount * 0.12);

/** The table lands, chairs slide up to it one by one and the plates come down. */
export function dining(): Act {
  const root = new THREE.Group();
  const gold = metal("#d3a552", 0.22);
  const white = paint("#f7f5f1", { roughness: 0.25, clearcoat: 0.6 });
  const table = group(root);
  put(table, box(1.9, 0.045, 0.72, 0.02), white, [0, 0.72, 0]);
  for (const x of [-0.6, 0.6]) for (const s of [1, -1]) put(table, rod(0.018, 0.78), gold, [x + s * 0.09, 0.35, 0], [0, 0, s * 0.42]);
  const green = velvet("#0f5c46");
  const makeChair = () => {
    const chair = group(root);
    put(chair, box(0.42, 0.1, 0.4, 0.05, 6), green, [0, 0.44, 0]);
    put(chair, box(0.36, 0.4, 0.07, 0.035, 6), green, [0, 0.68, -0.205], [-0.12, 0, 0]);
    for (const s of [1, -1]) put(chair, box(0.06, 0.3, 0.16, 0.03, 5), green, [s * 0.19, 0.62, -0.13], [-0.1, s * 0.6, 0]);
    for (const x of [-1, 1]) for (const z of [-1, 1]) put(chair, rod(0.009, 0.42, 0.013), gold, [x * 0.17, 0.2, z * 0.16], [z * -0.1, 0, x * 0.1]);
    return chair;
  };
  const chairs = [-0.6, 0, 0.6].flatMap((x) => [{ x, side: 1 }, { x, side: -1 }]).map((c) => ({ ...c, chair: makeChair() }));
  const plates = [-0.6, 0, 0.6].flatMap((x) => [0.2, -0.2].map((z) => {
    const plate = group(root);
    put(plate, turned([[0, 0], [0.06, 0], [0.115, 0.012], [0.118, 0.016], [0.06, 0.007], [0, 0.007]], 40), paint("#ffffff", { roughness: 0.12, clearcoat: 1 }));
    put(plate, turned([[0, 0.012], [0.03, 0.012], [0.055, 0.03], [0.062, 0.05], [0.055, 0.05], [0.03, 0.02], [0, 0.02]], 32), paint("#0f7a5a", { roughness: 0.2, clearcoat: 1 }));
    return { plate, x, z };
  }));
  const bowl = group(root);
  put(bowl, turned([[0, 0], [0.06, 0], [0.12, 0.05], [0.14, 0.09], [0.13, 0.09], [0.1, 0.04], [0, 0.02]], 40), gold);
  ["#ff5a2a", "#f6b71c", "#d3062b", "#f08a1c", "#7fb35e"].forEach((c, i) => put(bowl, new THREE.SphereGeometry(0.045, 20, 16), paint(c, { roughness: 0.4 }), [Math.cos(i * 1.256) * 0.055, 0.085 + (i % 2) * 0.02, Math.sin(i * 1.256) * 0.055]));
  return {
    root, length: 9, rest: 7, view: { y: 0.5, r: 1.3, yaw: 0.5, pitch: 0.3 },
    play(t) {
      const end = 1 - ramp(t, 8.3, 8.9);
      table.position.y = fall(t, 0, 0.9, 1.4);
      table.scale.setScalar(Math.max(0.001, Math.min(1, t * 4) * end));
      chairs.forEach(({ x, side, chair }, i) => {
        const start = 0.9 + i * 0.42;
        const come = ramp(t, start, start + 0.9);
        chair.position.set(x, bump(t, start + 0.75, start + 1.05) * 0.02, side * lerp(1.5, 0.5, come));
        chair.rotation.y = side > 0 ? Math.PI : 0;
        chair.rotation.y += (1 - come) * side * 1.2;
        chair.rotation.x = bump(t, start + 0.6, start + 1.2) * 0.07;
        chair.scale.setScalar(Math.max(0.001, Math.min(1, come * 3) * end));
      });
      plates.forEach(({ plate, x, z }, i) => {
        const start = 3.6 + i * 0.16;
        plate.position.set(x, 0.743 + fall(t, start, 0.7, 0.8), z);
        plate.rotation.y = ramp(t, start, start + 1) * 4;
        plate.rotation.x = press(t, start + 0.42, 0.8) * 0.12;
        plate.scale.setScalar(t > start ? Math.max(0.001, end) : 0.001);
      });
      bowl.position.set(-0.3, 0.743 + fall(t, 4.8, 0.8, 0.9), 0);
      bowl.scale.setScalar(t > 4.8 ? Math.max(0.001, pop(t, 4.8, 0.8) * end) : 0.001);
    },
  };
}

/** Cushions drop in and bounce, then somebody you cannot see sits down. */
export function sofa(): Act {
  const root = new THREE.Group();
  const green = velvet("#12664f");
  const dark = velvet("#0c4a3a");
  put(root, box(2.05, 0.2, 0.82, 0.05, 6), green, [0, 0.3, 0]);
  put(root, box(2.05, 0.52, 0.16, 0.07, 6), green, [0, 0.58, -0.35], [-0.08, 0, 0]);
  for (const s of [1, -1]) {
    put(root, box(0.16, 0.36, 0.84, 0.07, 6), green, [s * 1.0, 0.46, 0]);
    for (const z of [0.3, -0.3]) put(root, rod(0.014, 0.2, 0.024), wood("#8a5a30", "#4a2a10"), [s * 0.88, 0.1, z], [z * 0.3, 0, s * 0.12]);
  }
  const seats = [-0.455, 0.455].map((x) => {
    const pivot = group(root, [x, 0.4, 0.03]);
    put(pivot, box(0.895, 0.17, 0.72, 0.065, 8), green, [0, 0.085, 0]);
    return pivot;
  });
  const backs = [-0.455, 0.455].map((x) => {
    const pivot = group(root, [x, 0.565, -0.2]);
    put(pivot, box(0.87, 0.4, 0.17, 0.075, 8), dark, [0, 0.2, 0]);
    return pivot;
  });
  const throws = [group(root), group(root)];
  put(throws[0], box(0.38, 0.38, 0.13, 0.062, 8), velvet("#f6b71c"), [0, 0.19, 0]);
  put(throws[1], box(0.34, 0.34, 0.12, 0.058, 8), velvet("#f9a6c3"), [0, 0.17, 0]);
  return {
    root, length: 9, rest: 5, view: { y: 0.48, r: 1.24, yaw: -0.42, pitch: 0.2 },
    play(t) {
      const up = ramp(t, 8, 8.8);
      const sit = during(t, 5.4, 7.4, 0.35) + press(t, 7.4, 0.8) * -0.12;
      seats.forEach((seat, i) => {
        const start = 0.3 + i * 0.35;
        seat.position.y = 0.4 + fall(t, start, 0.9, 1.3) + up * 1.3;
        squash(seat, press(t, start + 0.54, 0.7) * 0.3 + (i ? sit * 0.36 : 0));
        seat.visible = t > start && up < 1;
      });
      backs.forEach((back, i) => {
        const start = 1.2 + i * 0.35;
        back.position.y = 0.565 + fall(t, start, 0.9, 1.3) + up * 1.3;
        back.rotation.x = -0.16 - (i ? sit * 0.06 : 0);
        squash(back, press(t, start + 0.54, 0.7) * 0.22 + (i ? sit * 0.05 : 0));
        back.visible = t > start && up < 1;
      });
      throws.forEach((cushion, i) => {
        const start = 2.3 + i * 0.5;
        const h = fall(t, start, 1, 1.5) + up * 1.4;
        cushion.position.set(i ? -0.42 : -0.72, 0.57 + h, i ? 0.13 : 0.02);
        cushion.rotation.set(-0.3 - h, i ? -0.25 : 0.35, h * 1.6 + (i ? -0.12 : 0.12) - bump(t, 5.4, 6) * 0.1);
        squash(cushion, press(t, start + 0.6, 0.6) * 0.24);
        cushion.visible = t > start && up < 1;
      });
    },
  };
}

/** Hairpin legs swing in and screw tight, the top drops on, and coffee arrives still steaming. */
export function table(): Act {
  const root = new THREE.Group();
  const steel = paint("#17171a", { roughness: 0.4, metalness: 0.8 });
  const top = group(root);
  const plank = wood("#b57c43", "#5a3112", [1, 0.35]);
  [-0.21, 0, 0.21].forEach((z) => put(top, box(1.7, 0.07, 0.205, 0.008), plank, [0, 0, z]));
  const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => {
    const leg = group(root);
    put(leg, pipe([[-0.055, 0, 0], [-0.03, -0.25, 0], [-0.01, -0.53, 0], [0, -0.55, 0], [0.01, -0.53, 0], [0.03, -0.25, 0], [0.055, 0, 0]], 0.0095, 60), steel);
    put(leg, box(0.16, 0.008, 0.09, 0.003), steel);
    return { leg, x, z };
  });
  const mug = group(root);
  const clay = paint("#ff5a2a", { roughness: 0.3, clearcoat: 0.7 });
  put(mug, turned([[0, 0], [0.065, 0], [0.075, 0.01], [0.08, 0.15], [0.074, 0.152], [0.07, 0.145], [0.068, 0.125], [0, 0.125]], 48), clay);
  put(mug, new THREE.TorusGeometry(0.042, 0.011, 12, 32), clay, [0.095, 0.08, 0]);
  put(mug, new THREE.CircleGeometry(0.068, 32), paint("#3a1d0d", { roughness: 0.1, clearcoat: 1 }), [0, 0.127, 0], [-Math.PI / 2, 0, 0]);
  const books = group(root);
  [["#1f45d8", 0.36, 0.05], ["#f6b71c", 0.32, 0.04]].forEach(([c, w, h], i) => {
    put(books, box(w as number, h as number, 0.25, 0.006), paint(c as string, { roughness: 0.6 }), [0, 0.025 + i * 0.046, 0], [0, i * 0.3, 0]);
    put(books, box((w as number) - 0.01, (h as number) - 0.012, 0.246, 0.002), paint("#fbf6ea"), [0.008, 0.025 + i * 0.046, 0], [0, i * 0.3, 0]);
  });
  const steam = new Specks(44, "#ffffff");
  root.add(steam.points);
  return {
    root, length: 9, rest: 6, view: { y: 0.44, r: 1.12, yaw: 0.5, pitch: 0.24 },
    play(t) {
      const gone = ramp(t, 8.1, 8.8);
      const drop = fall(t, 1.9, 0.9, 1);
      top.position.y = 0.59 + drop;
      top.scale.setScalar(t > 1.9 ? Math.max(0.001, Math.min(1, (t - 1.9) * 5) * (1 - gone)) : 0.001);
      legs.forEach(({ leg, x, z }, i) => {
        const start = 0.2 + i * 0.25;
        const come = ramp(t, start, start + 0.9);
        leg.position.set(x * lerp(1.5, 0.72, come), 0.552 + (1 - come) * 0.5, z * lerp(0.9, 0.22, come));
        leg.rotation.set(z * -0.13, (1 - come) * Math.PI * 4 + x * z * -0.7, x * 0.13);
        leg.scale.setScalar(Math.max(0.001, Math.min(1, come * 3) * (1 - gone)));
      });
      const kick = press(t, 2.44, 0.5) * 0.012;
      root.position.y = Math.max(0, kick);
      mug.position.set(0.42, 0.625 + fall(t, 3.2, 0.8, 0.9), 0.05);
      mug.rotation.z = press(t, 3.68, 0.6) * 0.09;
      mug.scale.setScalar(t > 3.2 ? Math.max(0.001, 1 - gone) : 0.001);
      books.position.set(-0.38, 0.626 + fall(t, 2.8, 0.8, 0.9), -0.02);
      books.rotation.y = 0.4 + (1 - ramp(t, 2.8, 3.6)) * 2;
      books.scale.setScalar(t > 2.8 ? Math.max(0.001, 1 - gone) : 0.001);
      const hot = during(t, 3.8, 8.3, 0.6);
      for (let i = 0; i < 44; i++) {
        const age = (t * 0.42 + i / 44) % 1;
        steam.set(i, 0.42 + Math.sin(age * 6 + i * 0.7 + t) * 0.045 * age, 0.76 + age * 0.55, 0.05 + Math.cos(age * 5 + i) * 0.03 * age, 0.08 + age * 0.17, hot * 0.22 * Math.sin(age * Math.PI));
      }
      steam.done();
    },
  };
}

/** Legs pop in, the seat drops, and it hops round to face you. */
export function armchair(): Act {
  const root = new THREE.Group();
  const it = group(root);
  const yellow = velvet("#f2b50f");
  const walnut = wood("#5b3a22", "#2a170b");
  const frame = group(it);
  put(frame, box(0.98, 0.16, 0.86, 0.06, 6), yellow, [0, 0.36, 0]);
  put(frame, box(0.86, 0.78, 0.2, 0.09, 8), yellow, [0, 0.8, -0.36], [-0.2, 0, 0]);
  for (const x of [-0.18, 0, 0.18]) for (const y of [0.78, 0.98]) put(frame, new THREE.SphereGeometry(0.02, 16, 12), yellow, [x, y, -0.262 - (y - 0.8) * 0.2]);
  for (const s of [1, -1]) {
    put(frame, box(0.17, 0.3, 0.8, 0.075, 8), yellow, [s * 0.46, 0.55, 0.0], [0.1, 0, s * -0.06]);
  }
  const seat = group(it, [0, 0.43, 0.05]);
  put(seat, box(0.76, 0.18, 0.72, 0.07, 8), yellow, [0, 0.09, 0]);
  const legs = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, z]) => {
    const leg = group(it, [x * 0.38, 0.3, z * 0.32]);
    put(leg, rod(0.016, 0.31, 0.03), walnut, [x * 0.02, -0.145, z * 0.02], [z * -0.14, 0, x * 0.14]);
    return leg;
  });
  return {
    root, length: 8.5, rest: 4.4, view: { y: 0.6, r: 1.0, yaw: -0.5, pitch: 0.16 },
    play(t) {
      const gone = ramp(t, 7.8, 8.4);
      frame.position.y = fall(t, 0, 0.9, 1.1);
      frame.scale.setScalar(Math.max(0.001, Math.min(1, t * 5) * (1 - gone)));
      legs.forEach((leg, i) => leg.scale.setScalar(Math.max(0.001, pop(t, 0.8 + i * 0.16, 0.6) * (1 - gone))));
      seat.position.y = 0.43 + fall(t, 1.7, 0.9, 1.2);
      seat.visible = t > 1.7 && gone < 1;
      const sit = during(t, 5.4, 7, 0.35);
      squash(seat, press(t, 2.24, 0.7) * 0.32 + sit * 0.34);
      seat.scale.multiplyScalar(1 - gone * 0.999);
      const hop = bump(t, 3, 3.45) + bump(t, 3.5, 3.95) + bump(t, 4, 4.45);
      it.position.y = hop * 0.11;
      it.rotation.y = (ramp(t, 3, 3.45) + ramp(t, 3.5, 3.95) + ramp(t, 4, 4.45)) * ((Math.PI * 2) / 3);
      it.rotation.x = -sit * 0.03;
      const land = press(t, 3.45, 0.3) + press(t, 3.95, 0.3) + press(t, 4.45, 0.4);
      it.scale.set(1 + land * 0.012, 1 - land * 0.03, 1 + land * 0.012);
    },
  };
}

/** Every shelf fills from left to right, and the last book on a row always flops over. */
export function bookcase(): Act {
  const root = new THREE.Group();
  const oak = wood("#d8a565", "#8a5524", [0.6, 1]);
  const W = 1.8;
  const cell = 0.36;
  put(root, box(W + 0.04, 1.88, 0.02, 0.004), paint("#c08f55", { roughness: 0.8 }), [0, 0.94, -0.16]);
  for (let c = 0; c <= 5; c++) put(root, box(0.03, 1.88, 0.32, 0.004), oak, [-W / 2 + c * cell, 0.94, 0]);
  for (let r = 0; r <= 5; r++) put(root, box(W + 0.03, 0.03, 0.32, 0.004), oak, [0, 0.03 + r * 0.365, 0]);
  const inks = ["#1f45d8", "#ff4314", "#0b6b4a", "#f6b71c", "#8a1540", "#f9a6c3", "#f4efe2", "#26262b", "#5aa7a0", "#d9d2c0"];
  const books: { x: number; y: number; w: number; h: number; d: number; lean: number; at: number; c: number }[] = [];
  let n = 0;
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
    let x = -W / 2 + c * cell + 0.02;
    const stop = x + cell - 0.075 - seed(r * 5 + c) * 0.08;
    while (x < stop) {
      const w = 0.018 + seed(n) * 0.028;
      const last = x + w >= stop;
      const h = 0.2 + seed(n + 300) * 0.1;
      books.push({ x: x + w / 2, y: 0.045 + r * 0.365, w, h, d: 0.17 + seed(n + 70) * 0.06, lean: last ? 0.24 : 0, at: 0.3 + r * 0.55 + (c / 5) * 1.2 + seed(n + 9) * 0.35, c: Math.floor(seed(n + 700) * inks.length) });
      x += w + 0.002;
      n++;
    }
  }
  const shape = box(1, 1, 1, 0.04, 2);
  const crowd = new Crowd(root, shape, paint("#ffffff", { roughness: 0.55 }), books.length, (i) => inks[books[i].c]);
  const bands = new Crowd(root, new THREE.BoxGeometry(1, 1, 1), metal("#e8c67a", 0.3), books.length);
  const vector = new THREE.Vector3();
  return {
    root, length: 9.5, rest: 7, view: { y: 0.95, r: 1.3, yaw: -0.5, pitch: 0.08 },
    play(t) {
      books.forEach((b, i) => {
        const come = ramp(t, b.at, b.at + 0.55) * (1 - ramp(t, 8.3 + (b.x + 1) * 0.25, 8.75 + (b.x + 1) * 0.25));
        const flop = b.lean * pop(t, b.at + 0.75, 0.8);
        const z = 0.02 + (1 - come) * 0.75;
        const size = Math.min(1, come * 4);
        vector.set(0, b.h / 2, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), flop);
        const at: V3 = [b.x + vector.x + flop * 0.2, b.y + vector.y + (1 - come) * 0.1, z];
        crowd.set(i, at, [b.w * size, b.h * size, b.d * size], [(1 - come) * 0.5, 0, flop]);
        bands.set(i, [at[0], at[1] + b.h * 0.3, at[2]], b.c % 3 || size < 1 ? 0 : [b.w * 1.02, 0.01, b.d * 1.012], [(1 - come) * 0.5, 0, flop]);
      });
      crowd.done();
      bands.done();
    },
  };
}
