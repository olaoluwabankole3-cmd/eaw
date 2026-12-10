import { useEffect, useRef, type RefObject } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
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

// Parts that share a parent move together. Batch their geometry by material
// and shadow behavior while keeping treads and other independently moving parts separate.
function batchRigidMeshes(parent: THREE.Group, moving: Set<THREE.Object3D>) {
  const batches = new Map<string, THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]>();
  for (const part of parent.children) {
    if (!(part instanceof THREE.Mesh) || Array.isArray(part.material) || moving.has(part)) continue;
    const key = `${part.material.id}:${part.castShadow}:${part.receiveShadow}`;
    const meshes = batches.get(key) ?? [];
    meshes.push(part);
    batches.set(key, meshes);
  }
  for (const meshes of batches.values()) {
    if (meshes.length < 2) continue;
    const geometries = meshes.map(mesh => {
      mesh.updateMatrix();
      const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      return geometry.applyMatrix4(mesh.matrix);
    });
    const merged = mergeGeometries(geometries);
    geometries.forEach(geometry => geometry.dispose());
    if (!merged) continue;
    const batch = new THREE.Mesh(merged, meshes[0].material);
    batch.castShadow = meshes[0].castShadow;
    batch.receiveShadow = meshes[0].receiveShadow;
    for (const mesh of meshes) {
      parent.remove(mesh);
      mesh.geometry.dispose();
    }
    parent.add(batch);
  }
  for (const child of parent.children) {
    if (child instanceof THREE.Group) batchRigidMeshes(child, moving);
  }
}

function machineModel(webgl: THREE.WebGLRenderer | null) {
  const scene = new THREE.Scene();
  const machine = new THREE.Group();
  scene.add(machine);
  scene.add(new THREE.AmbientLight(0xdce7ff, 0.78));
  const key = new THREE.DirectionalLight(0xffdfb1, 2.7);
  key.position.set(-7, 11, 8);
  key.castShadow = Boolean(webgl);
  key.shadow.mapSize.set(1024, 512);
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
      ? new RoundedBoxGeometry(w, h, d, 1, Math.min(0.075, Math.min(w, h, d) * 0.22))
      : new THREE.BoxGeometry(w, h, d);
    return part(parent, geometry, color, x, y, z);
  }
  function ring(parent: THREE.Object3D, radius: number, tube: number, color: number, x: number, y: number, z: number) {
    return part(parent, new THREE.TorusGeometry(radius, tube, webgl ? 12 : 5, webgl ? 64 : 28), color, x, y, z);
  }

  const foundation = box(machine, 13.5, 0.5, 4.75, 0x142738, 0, -1.22, 0);
  const trim = box(machine, 13.48, 0.1, 4.71, gold, 0, -0.91, 0);
  for (const x of [-5.65, 5.65]) for (const z of [-1.62, 1.62]) {
    const foot = part(machine, new THREE.CylinderGeometry(0.27, 0.32, 0.22, 16), gold, x, -1.56, z);
    foot.receiveShadow = false;
    if (!webgl) foot.renderOrder = -5;
  }
  if (webgl) {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(38, 24), new THREE.ShadowMaterial({ opacity: 0.42 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.68;
    floor.receiveShadow = true;
    scene.add(floor);
    materials.set(-1, floor.material);
  }
  const deck = box(machine, 13.25, 0.12, 4.52, 0x294356, 0, -0.8, 0);
  // Keep the wide platform faces behind the smaller hardware in the SVG fallback.
  if (!webgl) {
    foundation.renderOrder = -4;
    trim.renderOrder = -3;
    deck.renderOrder = -2;
  }

  const railY = 0.65;
  const rollerRadius = 0.155;
  const beltTop = railY + rollerRadius + 0.022;
  const beltWidth = 0.88;
  const beltWrap = rollerRadius + 0.023;
  const beltPitchRadius = rollerRadius + 0.008;
  const beltRuns: {
    start: number;
    length: number;
    y: number;
    rollers: THREE.Group[];
    treads: THREE.Mesh[];
  }[] = [];

  function shaft(parent: THREE.Object3D, radius: number, span: number, color: number, x: number, y: number, z: number) {
    const mesh = part(parent, new THREE.CylinderGeometry(radius, radius, span, 16), color, x, y, z);
    mesh.rotation.x = Math.PI / 2;
    return mesh;
  }

  function conveyor(parent: THREE.Object3D, start: number, end: number, y: number, section: number) {
    const center = (start + end) / 2;
    const length = end - start;
    const wrap = beltWrap;
    const rollers: THREE.Group[] = [];
    const treads = Array.from({ length: Math.ceil(length * 2) + 2 }, () =>
      box(parent, 0.037, 0.012, 0.85, 0x41586b, 0, 0, 0)
    );
    beltRuns[section] = { start, length, y, rollers, treads };
    const inner = rollerRadius - 0.006;
    const loop = new THREE.Shape();
    loop.moveTo(start, y - wrap);
    loop.lineTo(end, y - wrap);
    loop.absarc(end, y, wrap, -Math.PI / 2, Math.PI / 2, false);
    loop.lineTo(start, y + wrap);
    loop.absarc(start, y, wrap, Math.PI / 2, 3 * Math.PI / 2, false);
    const cutout = new THREE.Path();
    cutout.moveTo(start, y - inner);
    cutout.lineTo(end, y - inner);
    cutout.absarc(end, y, inner, -Math.PI / 2, Math.PI / 2, false);
    cutout.lineTo(start, y + inner);
    cutout.absarc(start, y, inner, Math.PI / 2, 3 * Math.PI / 2, false);
    loop.holes.push(cutout);
    part(parent, new THREE.ExtrudeGeometry(loop, { depth: beltWidth, bevelEnabled: false, curveSegments: 7 }), 0x132333, 0, 0, -beltWidth / 2);

    for (const side of [-1, 1]) {
      const z = side * 0.64;
      box(parent, length + 0.22, 0.22, 0.16, gold, center, y - 0.12, z);
      box(parent, length + 0.22, 0.032, 0.17, paleGold, center, y + 0.003, z);
      for (const x of [start, end]) shaft(parent, 0.095, 0.045, paleGold, x, y, side * 0.74);
    }
    for (const x of [start, end]) {
      const axle = new THREE.Group();
      axle.position.set(x, y, 0);
      parent.add(axle);
      shaft(axle, rollerRadius, 0.94, navy, 0, 0, 0);
      shaft(axle, 0.051, 1.69, gold, 0, 0, 0);
      shaft(axle, 0.23, 0.10, gold, 0, 0, 0.82);
      for (let spoke = 0; spoke < 4; spoke++) {
        const angle = spoke * Math.PI / 2;
        box(axle, 0.075, 0.075, 0.035, navy, Math.cos(angle) * 0.13, Math.sin(angle) * 0.13, 0.88);
      }
      rollers.push(axle);
    }
    const driveX = section === 2 ? end : start;
    box(parent, 0.42, 0.38, 0.18, navy, driveX, y, -0.845);
    shaft(parent, 0.155, 0.32, gold, driveX, y, -1.04);
    for (const z of [-0.95, -1.03, -1.11, -1.18]) {
      shaft(parent, 0.166, 0.024, navy, driveX, y, z);
    }
    for (const offset of [0.24, 0.72]) {
      shaft(parent, 0.079, 0.89, navy, start + length * offset, y + rollerRadius - 0.08, 0);
    }
  }

  conveyor(machine, -6.05, -1.08, railY, 0);
  conveyor(machine, 1.08, 6.05, railY, 2);
  for (const x of [-5.5, -1.65, 1.65, 5.5]) {
    box(machine, 0.26, 1.28, 1.46, navy, x, -0.055, 0);
    box(machine, 0.66, 0.09, 1.73, gold, x, -0.68, 0);
  }

  const bridge = new THREE.Group();
  machine.add(bridge);
  conveyor(bridge, -0.7, 0.7, 0, 1);
  box(bridge, 1.63, 0.23, 1.49, navy, 0, -0.26, 0);

  const guides = new THREE.Group();
  machine.add(guides);
  const travelHeight = 1.65;
  for (const z of [-0.94, 0.94]) {
    part(guides, new THREE.CylinderGeometry(0.068, 0.068, 3.72, 12), paleGold, 0, 1.14, z);
    box(guides, 0.58, 0.14, 0.42, navy, 0, -0.68, z);
    box(bridge, 0.25, 0.17, 0.34, gold, 0, -0.13, z);
  }
  box(guides, 0.85, 0.16, 2.24, navy, 0.12, 2.92, 0);
  part(guides, new THREE.CylinderGeometry(0.18, 0.18, 0.29, 18), gold, 0.3, 3.145, -0.94);
  const leadScrew = new THREE.Group();
  leadScrew.position.set(0.3, 1.135, -0.94);
  guides.add(leadScrew);
  part(leadScrew, new THREE.CylinderGeometry(0.068, 0.068, 3.65, 12), navy, 0, 0, 0);
  const pitch = 0.19;
  const helix = new THREE.CatmullRomCurve3(Array.from({ length: 109 }, (_, index) => {
    const y = -1.7 + index / 108 * 3.43;
    const angle = y / pitch * Math.PI * 2;
    return new THREE.Vector3(Math.cos(angle) * 0.081, y, Math.sin(angle) * 0.081);
  }));
  part(leadScrew, new THREE.TubeGeometry(helix, webgl ? 160 : 94, 0.013, 4), gold, 0, 0, 0);
  box(bridge, 0.3, 0.25, 0.3, navy, 0.3, -0.11, -0.94);

  const stampX = 4.0;
  const camHeight = 1.86;
  const camRadius = 0.248;
  const camOffset = 0.11;
  const stampDepth = 0.065;
  const invoiceY = beltTop + 0.028;
  const followerLength = camHeight - camOffset - camRadius - (invoiceY + 0.0275 + stampDepth);
  for (const z of [-0.93, 0.93]) {
    box(machine, 0.19, 2.73, 0.19, navy, stampX, 0.69, z);
  }
  box(machine, 0.74, 0.18, 2.14, gold, stampX, 2.01, 0);
  shaft(machine, 0.061, 1.76, navy, stampX, camHeight, 0);
  for (const z of [-0.75, 0.75]) shaft(machine, 0.13, 0.18, navy, stampX, camHeight, z);
  shaft(machine, 0.18, 0.35, gold, stampX, camHeight, -1.1);
  box(machine, 0.4, 0.13, 2.01, navy, stampX, 1.35, 0);
  const cam = new THREE.Group();
  cam.position.set(stampX, camHeight, 0.16);
  machine.add(cam);
  shaft(cam, camRadius, 0.24, gold, 0, camOffset, 0);
  shaft(cam, 0.072, 0.3, paleGold, 0, 0, 0);
  const stamp = new THREE.Group();
  machine.add(stamp);
  part(stamp, new THREE.CylinderGeometry(0.045, 0.052, followerLength, 12), paleGold, stampX, followerLength / 2, 0.16);
  box(stamp, 0.43, stampDepth * 2, 0.5, navy, stampX, 0, 0.16);
  const springCurve = new THREE.CatmullRomCurve3(Array.from({ length: 57 }, (_, index) => {
    const t = index / 56;
    const angle = t * Math.PI * 10;
    return new THREE.Vector3(Math.cos(angle) * 0.084, t, Math.sin(angle) * 0.084);
  }));
  const returnSpring = part(machine, new THREE.TubeGeometry(springCurve, 56, 0.013, 4), paleGold, stampX, 1.415, 0.16);

  const invoice = new THREE.Group();
  machine.add(invoice);
  box(invoice, 0.94, 0.055, 0.7, 0xffedc6, 0, 0, 0);
  box(invoice, 0.68, 0.001, 0.07, gold, -0.035, 0.028, -0.24);
  for (const z of [-0.105, 0.04, 0.14]) box(invoice, 0.64, 0.001, 0.024, navy, -0.045, 0.028, z);
  const paidMark = box(invoice, 0.35, 0.002, 0.21, 0x3a8567, 0, 0.0285, 0.16);
  paidMark.rotation.y = -0.19;
  const signal = ring(machine, 0.52, 0.026, red, 0, -0.69, 0);
  signal.rotation.x = -Math.PI / 2;
  if (webgl) {
    batchRigidMeshes(machine, new Set([signal, returnSpring, paidMark, ...beltRuns.flatMap(run => run.treads)]));
  }
  return { scene, bridge, beltRuns, beltWrap, beltPitchRadius, leadScrew, travelHeight, pitch, stamp, cam, camHeight, camOffset, camRadius, followerLength, returnSpring, invoice, invoiceY, paidMark, signal, materials, railY, brush, environment };
}

export default function CashFlowMachine({ progress, step, reduced }: {
  progress: RefObject<number>;
  step: number;
  reduced: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const invoiceTag = useRef<HTMLSpanElement>(null);
  const invoiceLeader = useRef<HTMLSpanElement>(null);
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
      webgl.setPixelRatio(Math.min(devicePixelRatio, 1.4));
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
    const fallback = renderer instanceof SVGRenderer;
    const labelWidths = new WeakMap<HTMLSpanElement, number>();
    let width = 0, height = 0, frame = 0, previousTime = 0, nextFallbackFrame = 0, sampled = -1, visible = false;
    function labelWidth(label: HTMLSpanElement) {
      const cached = labelWidths.get(label);
      if (cached !== undefined) return cached;
      const value = label.offsetWidth;
      labelWidths.set(label, value);
      return value;
    }
    function invalidateLabelWidths() {
      for (const label of [invoiceTag.current, salesTag.current, cashTag.current, bridgeTag.current]) {
        if (label) labelWidths.delete(label);
      }
      sampled = -1;
    }
    document.fonts?.addEventListener("loadingdone", invalidateLabelWidths);
    const resize = new ResizeObserver(() => {
      width = element.clientWidth;
      height = element.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      invalidateLabelWidths();
    });
    const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    resize.observe(element);
    intersection.observe(element);

    function draw(time: number) {
      frame = requestAnimationFrame(draw);
      if (!visible || !width || !height) return;
      const { step, reduced } = state.current;
      const target = reduced ? [0.2, 0.51, 0.74, 1][step] : progress.current;
      if (fallback && sampled >= 0 && time < nextFallbackFrame - 2) return;
      const delta = Math.min(time - previousTime, 100);
      previousTime = time;
      const eased = sampled < 0 || reduced ? target : THREE.MathUtils.damp(sampled, target, 11, delta / 1000);
      const p = Math.abs(target - eased) < 0.00025 ? target : eased;
      if (Math.abs(p - sampled) < 0.000002) return;
      sampled = p;
      if (fallback) nextFallbackFrame = Math.max(nextFallbackFrame + 1000 / 30, time + 15);
      const repair = smooth(0.35, 0.59, p);
      const feed = smooth(0.03, 0.24, p) * 3.82;
      const transfer = smooth(0.60, 0.84, p) * 5.48;
      const stampCycle = smooth(0.845, 0.93, p) * Math.PI * 2;
      const release = smooth(0.94, 1, p) * 1.38;
      const paid = smooth(0.885, 0.93, p);

      model.bridge.position.y = model.railY + (1 - repair) * model.travelHeight;
      model.leadScrew.rotation.y = -repair * model.travelHeight / model.pitch * Math.PI * 2;

      const rollerTravel = [
        feed + Math.min(transfer, 1.14),
        clamp((transfer - 0.38) / 2.54) * 2.54,
        Math.max(0, transfer - 1.92) + release,
      ];
      // One distance drives both the belt and its rollers. The tread follows
      // the same loop as the belt, including both return arcs.
      model.beltRuns.forEach(({ start, length, y, rollers, treads }, i) => {
        const distance = rollerTravel[i];
        const arc = Math.PI * model.beltPitchRadius;
        const perimeter = 2 * (length + arc);
        rollers.forEach((roller) => { roller.rotation.z = -distance / model.beltPitchRadius; });
        treads.forEach((tread, index) => {
          const position = (index * perimeter / treads.length + distance) % perimeter;
          if (position < length) {
            tread.position.set(start + position, y + model.beltWrap, 0);
            tread.rotation.z = 0;
          } else if (position >= length + arc && position < 2 * length + arc) {
            tread.position.set(start + 2 * length + arc - position, y - model.beltWrap, 0);
            tread.rotation.z = Math.PI;
          } else {
            const right = position < length + arc;
            const angle = right
              ? Math.PI / 2 - (position - length) / model.beltPitchRadius
              : -Math.PI / 2 - (position - 2 * length - arc) / model.beltPitchRadius;
            tread.position.set(start + (right ? length : 0) + Math.cos(angle) * model.beltWrap, y + Math.sin(angle) * model.beltWrap, 0);
            tread.rotation.z = angle - Math.PI / 2;
          }
        });
      });
      const invoiceX = -5.3 + feed + transfer + release;
      model.invoice.position.set(invoiceX, model.invoiceY, 0);
      model.paidMark.visible = stampCycle >= Math.PI;
      model.cam.rotation.z = stampCycle;
      const horizontalOffset = Math.sin(stampCycle) * model.camOffset;
      const underside = model.camHeight + Math.cos(stampCycle) * model.camOffset
        - Math.sqrt(model.camRadius ** 2 - horizontalOffset ** 2);
      model.stamp.position.y = underside - model.followerLength;
      model.returnSpring.scale.y = underside - 0.055 - model.returnSpring.position.y;
      model.signal.visible = repair < 0.99;
      model.signal.scale.setScalar(1 + (reduced ? 0 : Math.sin(p * 88) * 0.15));

      const tight = smooth(0.10, 0.37, p) * (1 - smooth(0.51, 0.81, p));
      const compact = window.innerWidth < 768 || (window.innerWidth < 1024 && window.innerHeight <= 490);
      const bridgeDetail = smooth(0.35, 0.55, p) * (1 - smooth(0.65, 0.8, p));
      const pressDetail = smooth(0.72, 0.847, p) * (1 - smooth(0.91, 0.995, p));
      const detail = Math.max(bridgeDetail, pressDetail);
      const portrait = compact && window.innerHeight > 490;
      const focusX = 0.18 + paid * 0.22;
      const panX = (invoiceX - focusX) * detail * (portrait ? 0.83 : 0.67);
      if (compact) {
        const distance = Math.max(17.4, (22.9 - tight * 0.4) / camera.aspect) * (1 - detail * (portrait ? 0.33 : 0.18));
        camera.position.set(panX + distance * (0.49 - tight * 0.05), distance * (0.56 + tight * 0.03), distance * 0.70);
        look.set(focusX + panX, THREE.MathUtils.lerp(-0.43 + tight * 0.18, 1.02, detail), 0);
      } else {
        const distance = Math.max(18.1 - tight * 1.1, 24.4 / camera.aspect) * (1 - detail * 0.24);
        camera.position.set(panX + 2.6 - tight * 0.8 + paid * 0.9, 6.2 + tight * 1.75, distance);
        const detailY = height > 420 ? -1.15 : -0.35;
        look.set(focusX + panX, THREE.MathUtils.lerp(0.15 + tight * 0.22, detailY, detail), 0);
      }
      camera.lookAt(look);
      renderer.render(model.scene, camera);

      function placeLabel(label: HTMLSpanElement | null, x: number, y: number, z: number, opacity: number) {
        if (!label) return;
        projected.set(x, y, z).project(camera);
        const center = (projected.x * 0.5 + 0.5) * width;
        const margin = compact ? labelWidth(label) / 2 + 6 : 0;
        const xPosition = compact ? THREE.MathUtils.clamp(center, margin, width - margin) : center;
        label.style.transform = `translate(${xPosition}px,${(-projected.y * 0.5 + 0.5) * height}px) translate(-50%, -50%)`;
        label.style.opacity = String(opacity);
      }
      const invoiceLabel = model.paidMark.visible ? "INV-1042 · Paid" : "INV-1042";
      const badge = invoiceTag.current;
      const leader = invoiceLeader.current;
      if (badge && leader) {
        if (badge.textContent !== invoiceLabel) {
          badge.textContent = invoiceLabel;
          labelWidths.delete(badge);
        }
        projected.set(invoiceX, model.invoiceY, 0).project(camera);
        const paperX = (projected.x * 0.5 + 0.5) * width;
        let paperTop = height;
        // Position the callout beyond the projected sheet, regardless of camera angle.
        for (const dx of [-0.47, 0.47]) {
          for (const z of [-0.35, 0.35]) {
            projected.set(invoiceX + dx, model.invoiceY + 0.0275, z).project(camera);
            paperTop = Math.min(paperTop, (0.5 - projected.y * 0.5) * height);
          }
        }
        const badgeHalf = labelWidth(badge) / 2;
        const pressOffset = pressDetail * (compact ? 31 : 52);
        const badgeX = THREE.MathUtils.clamp(paperX + pressOffset, badgeHalf + 8, width - badgeHalf - 8);
        const badgeBottom = paperTop - (compact ? 22 : 32);
        const lineX = paperX - badgeX;
        const lineY = paperTop - 5 - badgeBottom;
        badge.style.transform = `translate(${badgeX}px,${badgeBottom}px) translate(-50%, -100%)`;
        badge.style.opacity = "1";
        leader.style.width = `${Math.hypot(lineX, lineY)}px`;
        leader.style.transform = `translate(${badgeX}px,${badgeBottom}px) rotate(${Math.atan2(lineY, lineX)}rad)`;
        leader.style.opacity = "1";
      }
      placeLabel(salesTag.current, -4.6, -0.48, 1.7, 1 - tight * 0.78);
      placeLabel(cashTag.current, 4.6, -0.48, 1.7, 1 - tight * 0.78);
      placeLabel(bridgeTag.current, 0.18, 3.48, -0.94, smooth(0.35, 0.46, p) * (1 - smooth(0.62, 0.76, p)));
    }
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      document.fonts?.removeEventListener("loadingdone", invalidateLabelWidths);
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
    <span className="cash-invoice-leader" ref={invoiceLeader} />
    <span className="cash-invoice-marker cash-paper-callout" ref={invoiceTag}>INV-1042</span>
    <span className="cash-invoice-marker cash-machine-label" ref={salesTag}>Sales</span>
    <span className="cash-invoice-marker cash-machine-label" ref={cashTag}>Cash collected</span>
    <span className="cash-invoice-marker" ref={bridgeTag}>Finance takes ownership</span>
  </div>;
}
