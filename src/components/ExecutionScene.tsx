import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

type Point = [number, number];
const warehouse: Point = [-8, 6];
const stores: Point[] = [[7, 5], [7, -5], [-2, -5]];
const routes: Point[][] = [
  [warehouse, [-8, 2], [7, 2], stores[0], [7, 2], [-2, 2], stores[2], [-2, 2], [7, 2], stores[1]],
  [warehouse, [-8, -5], stores[2], stores[1], stores[0]],
];
const brass = 0xd5ae75;

function box(parent: THREE.Object3D, size: [number, number, number], position: [number, number, number], color: number, metalness = 0) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(...size),
    new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.74 }),
  );
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function building(parent: THREE.Object3D, [x, z]: Point, depot = false) {
  const width = depot ? 4.4 : 2.5;
  const depth = depot ? 2.8 : 1.75;
  const height = depot ? 1.95 : 1.12;
  box(parent, [width + 0.75, 0.14, depth + 0.66], [x, 0.08, z], 0x65717a);
  box(parent, [width, height, depth], [x, height / 2 + 0.15, z], depot ? 0x84929d : 0x566875);
  box(parent, [width + 0.18, 0.16, depth + 0.18], [x, height + 0.22, z], 0x253d54);
  for (let i = -1; i <= 1; i++) {
    const doorX = x + i * (depot ? 1.26 : 0.68);
    const doorWidth = depot ? 0.94 : 0.46;
    const doorZ = z - depth / 2 - 0.025;
    box(parent, [doorWidth, depot ? 1.24 : 0.6, 0.05], [doorX, depot ? 0.8 : 0.65, doorZ], 0x142535);
    if (depot) {
      for (let slat = 0; slat < 6; slat++) {
        box(parent, [doorWidth, 0.023, 0.035], [doorX, 0.38 + slat * 0.15, doorZ - 0.03], 0x71838e);
      }
      box(parent, [0.72, 0.055, 0.65], [doorX, 0.18, doorZ - 0.45], 0x8d704d);
    }
  }
  box(parent, [width - 0.28, 0.075, 0.3], [x, height + 0.01, z - depth / 2 - 0.12], brass, 0.4);
}

function routeMesh(points: Point[], color: number) {
  const line = new THREE.CurvePath<THREE.Vector3>();
  points.slice(1).forEach(([x, z], i) => {
    const [previousX, previousZ] = points[i];
    line.add(new THREE.LineCurve3(new THREE.Vector3(previousX, 0.105, previousZ), new THREE.Vector3(x, 0.105, z)));
  });
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.34 });
  line.curves.forEach((curve) => group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 1, 0.047, 8), material)));
  return { group, line };
}

function setup(host: HTMLDivElement) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 110);
  scene.add(new THREE.HemisphereLight(0xe7edf1, 0x233447, 2.05));
  const sun = new THREE.DirectionalLight(0xffdfb3, 2.7);
  sun.position.set(-9, 16, -11);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, far: 65 });
  sun.shadow.normalBias = 0.035;
  scene.add(sun);

  box(scene, [26, 0.36, 19], [0, -0.21, 0], 0x1c3448);
  const city = new THREE.Group();
  scene.add(city);
  for (const x of [-8, -2, 7]) {
    box(city, [1.17, 0.035, 15.5], [x, 0, 0], 0x344552);
    for (let z = -7; z <= 7; z += 1.1) box(city, [0.028, 0.015, 0.48], [x, 0.026, z], 0xa4a89e);
  }
  for (const z of [-5, 2, 6]) {
    box(city, [22, 0.035, 1.18], [0, 0, z], 0x344552);
    for (let x = -10; x <= 10; x += 1.1) box(city, [0.48, 0.015, 0.028], [x, 0.029, z], 0xa4a89e);
  }

  building(city, [-8, 7.65], true);
  stores.forEach(([x, z]) => building(city, [x + 1.85, z]));
  const blocks: Point[] = [[-5.1, -1.8], [1.4, -1.2], [2.4, 4.1], [4.1, 4.1], [-4.7, 3.8], [-10.4, -3.2], [9.8, -0.7], [3.8, -7], [-5.3, -7.1]];
  blocks.forEach(([x, z], i) => {
    const height = 0.45 + (i % 4) * 0.26;
    box(city, [1.08, height, 1.13], [x, height / 2, z], i % 2 ? 0x41566a : 0x304858);
    box(city, [1.19, 0.08, 1.22], [x, height + 0.025, z], 0x6b7a80);
  });

  const deliveryMarkers = stores.map(([x, z]) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.27, 0.34, 24),
      new THREE.MeshBasicMaterial({ color: brass, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.055, z);
    scene.add(ring);
    return ring;
  });

  const truck = new THREE.Group();
  box(truck, [1.18, 0.11, 0.5], [0, 0.18, 0], 0x11212d);
  box(truck, [0.77, 0.43, 0.49], [-0.15, 0.42, 0], 0xd8d7cd);
  box(truck, [0.39, 0.32, 0.47], [0.43, 0.34, 0], 0xac8147);
  box(truck, [0.028, 0.12, 0.35], [0.633, 0.445, 0], 0x3b6071);
  box(truck, [0.029, 0.052, 0.4], [0.635, 0.245, 0], 0xf0dec3);
  for (const x of [-0.36, 0.43]) for (const z of [-0.24, 0.24]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.085, 12), new THREE.MeshStandardMaterial({ color: 0x141820 }));
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(x, 0.13, z);
    truck.add(wheel);
  }
  scene.add(truck);

  const paths = [routeMesh(routes[0], 0xcf895b), routeMesh(routes[1], brass)];
  paths.forEach(({ group }) => scene.add(group));

  return { scene, camera, renderer, truck, paths, deliveryMarkers };
}

interface Props { chapter: number; optimized: boolean; active: boolean; reduced: boolean }

export default function ExecutionScene({ chapter, optimized, active, reduced }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const state = useRef({ chapter, optimized, active, reduced });
  state.current = { chapter, optimized, active, reduced };
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let view: ReturnType<typeof setup>;
    try {
      view = setup(element);
    } catch {
      setUnavailable(true);
      return;
    }
    const { scene, camera, renderer, truck, paths, deliveryMarkers } = view;
    const focus = new THREE.Vector3();
    const nextFocus = new THREE.Vector3();
    const nextPosition = new THREE.Vector3();
    let frame = 0;
    let lastTime = 0;
    let travel = 0;
    let previousKey = "";
    let needsRender = true;
    let cameraReady = false;
    const observer = new ResizeObserver(() => {
      const { clientWidth, clientHeight } = element;
      if (!clientWidth || !clientHeight) return;
      renderer.setSize(clientWidth, clientHeight, false);
      camera.aspect = clientWidth / clientHeight;
      camera.updateProjectionMatrix();
      needsRender = true;
    });
    observer.observe(element);

    function draw(time: number) {
      frame = requestAnimationFrame(draw);
      const { active, chapter, optimized, reduced } = state.current;
      const delta = Math.min((time - lastTime) / 1000, 0.045);
      lastTime = time;
      if (!active) return;
      const key = chapter + ":" + optimized + ":" + reduced;
      if (key !== previousKey) {
        previousKey = key;
        travel = 0;
        needsRender = true;
      }
      if (reduced && !needsRender) return;
      const portrait = camera.aspect < 0.95;
      const path = paths[optimized ? 1 : 0].line;
      const journey = chapter === 0 ? 0.012 : chapter === 3 ? 0.98 : reduced ? 0.44 : (travel % 10) / 10;
      travel += delta;
      const point = path.getPointAt(journey);
      const direction = path.getTangentAt(journey);
      truck.position.set(point.x, 0, point.z);
      truck.rotation.y = Math.atan2(-direction.z, direction.x);
      paths[0].group.visible = chapter > 0 && !optimized;
      paths[1].group.visible = chapter > 0 && optimized;
      deliveryMarkers.forEach((marker, i) => {
        marker.visible = chapter > 0;
        marker.material.color.setHex(!optimized && i === 2 ? 0xd78161 : brass);
      });

      if (chapter === 0) {
        nextFocus.set(-7, 0.65, 6);
        nextPosition.set(portrait ? -3 : -1, portrait ? 5.6 : 5.2, portrait ? -2.5 : -3.5);
      } else if (portrait) {
        nextFocus.set(point.x * 0.76, 0.05, point.z * 0.65);
        nextPosition.copy(nextFocus).add(new THREE.Vector3(7.5, 12.5, 11.5));
      } else {
        nextFocus.set(0, 0, 0);
        nextPosition.set(chapter === 3 ? -13 : 15, chapter === 3 ? 17 : 24, chapter === 3 ? 16 : 18);
      }
      const ease = !cameraReady || reduced ? 1 : 1 - Math.exp(-delta * 3.2);
      camera.position.lerp(nextPosition, ease);
      focus.lerp(nextFocus, ease);
      camera.lookAt(focus);
      renderer.render(scene, camera);
      cameraReady = true;
      needsRender = false;
    }
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      const materials = new Set<THREE.Material>();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const meshMaterials = Array.isArray(object.material) ? object.material : [object.material];
          meshMaterials.forEach((material) => materials.add(material));
        }
      });
      materials.forEach((material) => material.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={host} className="execution-scene" aria-hidden="true">
    {unavailable && <div className={`execution-map-fallback ${optimized ? "execution-map-fallback--after" : ""}`}>
      <div /><div /><div /><div />
    </div>}
  </div>;
}
