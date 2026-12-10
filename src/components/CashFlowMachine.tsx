import { useEffect, useRef, type RefObject } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { SVGRenderer } from "three/addons/renderers/SVGRenderer.js";

const gold = 0xc99255;
const paleGold = 0xffce7f;
const navy = 0x27435d;
const red = 0xef7759;
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const smooth = (from: number, to: number, progress: number) => {
  const t = clamp((progress - from) / (to - from));
  return t * t * (3 - 2 * t);
};

function brushedMetal() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const paint = canvas.getContext("2d");
  if (!paint) return null;
  paint.fillStyle = "#b5b5b5";
  paint.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y++) {
    const lightness = 52 + Math.sin(y * 2.17) * 13 + Math.sin(y * 9.31) * 8;
    paint.fillStyle = `hsl(0 0% ${lightness}%)`;
    paint.fillRect(0, y, canvas.width, 1);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 2);
  return texture;
}

function machineModel(webgl: THREE.WebGLRenderer | null) {
  const scene = new THREE.Scene();
  const machine = new THREE.Group();
  scene.add(machine);
  scene.add(new THREE.AmbientLight(0xdce7ff, 0.78));
  const key = new THREE.DirectionalLight(0xffdfb1, 2.7);
  key.position.set(-7, 11, 8);
  key.castShadow = Boolean(webgl);
  key.shadow.mapSize.set(2048, 1024);
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 6, bottom: -6, near: 2, far: 32 });
  key.shadow.normalBias = 0.026;
  key.shadow.radius = 3;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x7faee7, 1.9);
  rim.position.set(5, 6, -8);
  scene.add(rim);

  const brush = webgl ? brushedMetal() : null;
  const studio = webgl ? new RoomEnvironment() : null;
  const reflections = webgl ? new THREE.PMREMGenerator(webgl) : null;
  const environment = studio && reflections ? reflections.fromScene(studio, 0.04) : null;
  if (environment) {
    scene.environment = environment.texture;
    scene.environmentIntensity = 0.78;
  }
  studio?.dispose();
  reflections?.dispose();

  const materials = new Map<number, THREE.Material>();
  function part(parent: THREE.Object3D, geometry: THREE.BufferGeometry, color: number, x: number, y: number, z: number) {
    if (!materials.has(color)) {
      const metal = color === gold || color === paleGold || color === navy;
      materials.set(color, webgl ? new THREE.MeshStandardMaterial({
        color,
        metalness: metal ? 0.76 : 0.12,
        roughness: metal ? 0.38 : 0.71,
        roughnessMap: metal ? brush : null,
        bumpMap: metal ? brush : null,
        bumpScale: metal ? 0.014 : 0,
        emissive: color === red ? red : 0x000000,
        emissiveIntensity: color === red ? 0.38 : 0,
      }) : new THREE.MeshPhongMaterial({ color, shininess: 64 }));
    }
    const mesh = new THREE.Mesh(geometry, materials.get(color));
    mesh.position.set(x, y, z);
    mesh.castShadow = Boolean(webgl);
    mesh.receiveShadow = Boolean(webgl);
    parent.add(mesh);
    return mesh;
  }
  function box(parent: THREE.Object3D, w: number, h: number, d: number, color: number, x: number, y: number, z: number) {
    const geometry = webgl && Math.min(w, h, d) > 0.08
      ? new RoundedBoxGeometry(w, h, d, 2, Math.min(0.075, Math.min(w, h, d) * 0.22))
      : new THREE.BoxGeometry(w, h, d);
    return part(parent, geometry, color, x, y, z);
  }
  function ring(parent: THREE.Object3D, radius: number, tube: number, color: number, x: number, y: number, z: number) {
    return part(parent, new THREE.TorusGeometry(radius, tube, webgl ? 12 : 5, webgl ? 64 : 28), color, x, y, z);
  }

  box(machine, 13.5, 0.5, 4.75, 0x142738, 0, -1.22, 0);
  box(machine, 13.48, 0.1, 4.71, gold, 0, -0.91, 0);
  for (const x of [-5.65, 5.65]) for (const z of [-1.62, 1.62]) {
    const foot = part(machine, new THREE.CylinderGeometry(0.27, 0.32, 0.22, 16), gold, x, -1.56, z);
    foot.receiveShadow = false;
  }
  if (webgl) {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(38, 24), new THREE.ShadowMaterial({ opacity: 0.42 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.68;
    floor.receiveShadow = true;
    scene.add(floor);
    materials.set(-1, floor.material);
  }
  box(machine, 13.25, 0.12, 4.52, 0x294356, 0, -0.8, 0);

  const railY = 0.65;
  for (const x of [-3.78, 3.78]) {
    for (const z of [-0.49, 0.49]) {
      box(machine, 5.93, 0.13, 0.15, gold, x, railY, z);
      box(machine, 5.93, 0.055, 0.18, paleGold, x, railY + 0.08, z);
    }
    for (let offset = -2.65; offset <= 2.7; offset += 0.67) {
      const roller = part(machine, new THREE.CylinderGeometry(0.077, 0.077, 1.01, 8), navy, x + offset, railY - 0.05, 0);
      roller.rotation.x = Math.PI / 2;
    }
    for (const stand of [-2, 1.8]) {
      box(machine, 0.25, 1.36, 0.86, navy, x + stand, -0.035, 0);
    }
  }

  const hubs = [-4.58, 4.58].map((x, i) => {
    const group = new THREE.Group();
    group.position.set(x, 1.45, 0);
    machine.add(group);
    for (const depth of [-0.65, 0.65]) {
      const hoop = ring(group, 1.26, 0.11, gold, 0, 0, depth);
      hoop.rotation.y = Math.PI / 2;
      const trim = ring(group, 1.26, 0.028, paleGold, 0, 0, depth + 0.095);
      trim.rotation.y = Math.PI / 2;
    }
    const rotor = new THREE.Group();
    group.add(rotor);
    const rim = ring(rotor, 1.05, 0.045, i ? paleGold : 0xa7c6dd, 0, 0, 0);
    rim.rotation.y = Math.PI / 2;
    for (let index = 0; index < 8; index++) {
      const angle = index * Math.PI / 4;
      const bolt = box(rotor, 0.27, 0.14, 0.14, paleGold, 0, Math.cos(angle) * 1.05, Math.sin(angle) * 1.05);
      bolt.rotation.x = angle;
    }
    box(group, 0.85, 0.42, 1.72, navy, 0, -1.92, 0);
    return rotor;
  });

  const bridge = new THREE.Group();
  machine.add(bridge);
  box(bridge, 1.58, 0.24, 1.26, gold, 0, -0.105, 0);
  for (const z of [-0.49, 0.49]) box(bridge, 1.55, 0.12, 0.15, paleGold, 0, 0, z);
  box(bridge, 0.9, 0.2, 0.52, navy, 0, -0.29, 0);
  for (const x of [-0.57, 0.57]) for (const z of [-0.46, 0.46]) {
    part(bridge, new THREE.CylinderGeometry(0.085, 0.085, 0.038, 8), paleGold, x, 0.074, z);
  }
  for (const x of [-0.73, 0.73]) {
    box(machine, 0.035, 0.075, 1.1, red, x, railY, 0);
  }

  const invoice = new THREE.Group();
  machine.add(invoice);
  box(invoice, 1.22, 0.09, 0.85, 0xffedc6, 0, 0, 0);
  box(invoice, 0.89, 0.018, 0.10, gold, -0.04, 0.053, -0.28);
  for (const z of [-0.11, 0.02, 0.15]) box(invoice, 0.81, 0.02, 0.026, navy, -0.065, 0.053, z);
  box(invoice, 0.25, 0.025, 0.14, red, 0.27, 0.06, 0.28);

  const tokens = Array.from({ length: 7 }, (_, index) => {
    const token = part(machine, new THREE.CylinderGeometry(0.31, 0.31, 0.13, 18), index % 2 ? gold : paleGold, 0, 0, 0);
    return token;
  });
  const signal = ring(machine, 0.52, 0.026, red, 0, -0.69, 0);
  signal.rotation.x = -Math.PI / 2;
  return { scene, bridge, hubs, invoice, tokens, signal, materials, railY, brush, environment };
}

export default function CashFlowMachine({ progress, step, reduced }: {
  progress: RefObject<number>;
  step: number;
  reduced: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const invoiceTag = useRef<HTMLSpanElement>(null);
  const salesTag = useRef<HTMLSpanElement>(null);
  const cashTag = useRef<HTMLSpanElement>(null);
  const bridgeTag = useRef<HTMLSpanElement>(null);
  const state = useRef({ step, reduced });
  state.current = { step, reduced };

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let renderer: THREE.WebGLRenderer | SVGRenderer;
    try {
      const webgl = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      webgl.setPixelRatio(Math.min(devicePixelRatio, 1.55));
      webgl.toneMapping = THREE.ACESFilmicToneMapping;
      webgl.toneMappingExposure = 1.18;
      webgl.shadowMap.enabled = true;
      webgl.shadowMap.type = THREE.PCFShadowMap;
      renderer = webgl;
    } catch {
      renderer = new SVGRenderer();
      renderer.setPrecision(2);
    }
    element.append(renderer.domElement);
    const model = machineModel(renderer instanceof THREE.WebGLRenderer ? renderer : null);
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 85);
    const look = new THREE.Vector3();
    const projected = new THREE.Vector3();
    let width = 0, height = 0, frame = 0, previousTime = 0, sampled = -1, visible = false;
    const resize = new ResizeObserver(() => {
      width = element.clientWidth;
      height = element.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      sampled = -1;
    });
    const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    resize.observe(element);
    intersection.observe(element);

    function draw(time: number) {
      frame = requestAnimationFrame(draw);
      if (!visible || !width || !height) return;
      const { step, reduced } = state.current;
      const target = reduced ? [0.2, 0.51, 0.74, 1][step] : progress.current;
      const p = sampled < 0 || reduced ? target : THREE.MathUtils.lerp(sampled, target, 0.25);
      if (Math.abs(p - sampled) < 0.00008 || time - previousTime < 33) return;
      sampled = p;
      previousTime = time;
      const repair = smooth(0.34, 0.57, p);
      const journey = smooth(0.58, 0.86, p);
      const paid = smooth(0.84, 0.95, p);
      const start = smooth(0, 0.17, p);
      const seat = smooth(0.51, 0.57, p);
      const impact = reduced ? 0 : Math.sin(seat * Math.PI * 2) * (1 - seat) * 0.13;
      model.bridge.position.y = model.railY + (1 - repair) * 3.7 + impact;
      model.bridge.rotation.z = (1 - smooth(0.36, 0.54, p)) * -0.7 + impact * 0.12;
      model.bridge.visible = p > 0.31;
      model.hubs[0].rotation.x = -start * 1.8 - journey * 1.5;
      model.hubs[1].rotation.x = -paid * 4;
      model.invoice.position.set(-5.45 + start * 3.9 + journey * 7.0, model.railY + 0.17, 0);
      const wobble = reduced ? 0 : Math.sin(start * Math.PI * 5) * (1 - start) * 0.065;
      model.invoice.rotation.set(wobble, -0.18 + journey * 0.3, impact * 0.2);
      model.invoice.scale.setScalar(1 - paid * 0.96);
      model.signal.visible = repair < 0.98;
      model.signal.scale.setScalar(1 + (reduced ? 0 : Math.sin(p * 88) * 0.23));
      model.tokens.forEach((token, index) => {
        const gain = clamp(paid * 1.8 - index * 0.11);
        token.visible = gain > 0.02;
        const arc = 3.1 * gain * (1 - gain);
        token.position.set(4.92 + gain * (0.42 + index * 0.028), 0.72 + index * 0.13 + arc, 0.05 + gain * 0.73);
        token.rotation.z = (1 - gain) * (Math.PI * 2 + index * 0.15);
      });

      const tight = smooth(0.10, 0.37, p) * (1 - smooth(0.51, 0.81, p));
      const wide = camera.aspect < 1.12 ? 22 : 13.6;
      const distance = wide - tight * 3.4;
      camera.position.set(3.1 - tight * 1.3 + paid * 1.65, 4.8 + tight * 2.3, distance);
      look.set(-0.42 + paid * 0.78, 0.72 + tight * 0.75, 0);
      camera.lookAt(look);
      renderer.render(model.scene, camera);

      function placeLabel(label: HTMLSpanElement | null, x: number, y: number, z: number, opacity: number) {
        if (!label) return;
        projected.set(x, y, z).project(camera);
        label.style.transform = `translate(${(projected.x * 0.5 + 0.5) * width}px,${(-projected.y * 0.5 + 0.5) * height}px) translate(-50%, -50%)`;
        label.style.opacity = String(opacity);
      }
      placeLabel(invoiceTag.current, model.invoice.position.x, model.invoice.position.y + 0.66, 0, 1 - paid);
      placeLabel(salesTag.current, -4.6, -0.48, 1.7, 1 - tight * 0.78);
      placeLabel(cashTag.current, 4.6, -0.48, 1.7, 1 - tight * 0.78);
      placeLabel(bridgeTag.current, 0, model.bridge.position.y + 0.52, -0.7, smooth(0.35, 0.46, p) * (1 - smooth(0.62, 0.76, p)));
    }
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      intersection.disconnect();
      model.scene.traverse((object) => { if (object instanceof THREE.Mesh) object.geometry.dispose(); });
      model.materials.forEach((material) => material.dispose());
      model.brush?.dispose();
      model.environment?.dispose();
      if (renderer instanceof THREE.WebGLRenderer) renderer.dispose();
      renderer.domElement.remove();
    };
  }, [progress]);

  return <div className="cash-machine" aria-hidden="true">
    <div className="cash-machine-renderer" ref={host} />
    <span className="cash-invoice-marker" ref={invoiceTag}>INV-1042</span>
    <span className="cash-invoice-marker cash-machine-label" ref={salesTag}>Sales</span>
    <span className="cash-invoice-marker cash-machine-label" ref={cashTag}>Cash collected</span>
    <span className="cash-invoice-marker" ref={bridgeTag}>Finance takes ownership</span>
  </div>;
}
