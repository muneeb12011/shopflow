import * as THREE from "three";

/** Big soft lamps round the figure, seen only as light and reflections. */
export function studio() {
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

/** Frees everything a scene graph holds on the graphics card. */
export function release(root: THREE.Object3D) {
  root.traverse((o) => {
    const { geometry, material } = o as THREE.Mesh;
    geometry?.dispose();
    for (const m of [material].flat() as (THREE.MeshPhysicalMaterial | undefined)[]) {
      m?.map?.dispose();
      m?.bumpMap?.dispose();
      m?.dispose();
    }
  });
}
