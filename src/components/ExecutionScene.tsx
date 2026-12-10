import { useEffect, useRef } from "react";
import * as THREE from "three";
import { SVGRenderer } from "three/addons/renderers/SVGRenderer.js";

const gold = 0xd9b580;
const slate = 0x527087;
const ink = 0x20364e;
const paper = 0xe1dfd4;

function box(parent: THREE.Object3D, size: [number, number, number], position: [number, number, number], color: number) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(...size),
    new THREE.MeshLambertMaterial({ color }),
  );
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function document(parent: THREE.Object3D, x: number, z: number, color = paper) {
  const sheet = new THREE.Group();
  sheet.position.set(x, 0, z);
  parent.add(sheet);
  box(sheet, [2.5, 0.12, 3.3], [0, 0, 0], color);
  box(sheet, [1.33, 0.025, 0.13], [-0.36, 0.071, -1.19], gold);
  [1.95, 1.55, 1.77, 1.22].forEach((length, index) => {
    box(sheet, [length, 0.024, 0.055], [(length - 1.95) / 2, 0.074, -0.65 + 0.28 * index], slate);
  });
  return sheet;
}

function makeRenderer(host: HTMLDivElement) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  } catch {
    renderer = new SVGRenderer();
    renderer.setPrecision(2);
  }
  host.appendChild(renderer.domElement);
  return renderer;
}

function makeScene() {
  const scene = new THREE.Scene();
  scene.add(new THREE.AmbientLight(0xe8ecf7, 0.85));
  const light = new THREE.DirectionalLight(0xffdfb6, 2.25);
  light.position.set(-4, 9, 5);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  Object.assign(light.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, far: 30 });
  light.shadow.normalBias = 0.035;
  scene.add(light);

  const workspace = new THREE.Group();
  scene.add(workspace);
  box(workspace, [12.2, 0.28, 8.2], [0, -0.42, 0], 0x263f53);
  box(workspace, [11.95, 0.12, 7.92], [0, -0.24, 0], 0x36526a);

  const [diagnose, prioritize, execute, review] = Array.from({ length: 4 }, () => {
    const group = new THREE.Group();
    workspace.add(group);
    return group;
  });

  const records = [
    document(diagnose, -3.15, 0.35),
    document(diagnose, 0, -0.55, 0xb8c7cc),
    document(diagnose, 3.15, 0.45),
  ];
  records[0].rotation.y = -0.2;
  records[2].rotation.y = 0.19;
  const finding = box(diagnose, [7.9, 0.1, 0.085], [0, 0.13, 1.48], gold);
  records.forEach((record) => box(record, [0.47, 0.06, 0.34], [0.61, 0.085, 0.8], gold));

  const strategy = new THREE.Group();
  prioritize.add(strategy);
  box(strategy, [5.9, 0.13, 4.55], [0, 0.05, 0], paper);
  box(strategy, [3.95, 0.03, 0.14], [-0.55, 0.13, -1.65], slate);
  for (let row = 0; row < 3; row++) {
    const z = -0.84 + row * 0.92;
    box(strategy, [0.37, 0.06, 0.37], [-2.15, 0.15, z], row === 0 ? gold : slate);
    box(strategy, [3.4 - row * 0.38, 0.03, 0.08], [-0.03, 0.135, z], ink);
  }
  const priorityCards = [
    box(prioritize, [2.4, 0.13, 0.67], [-4.3, 0.14, 1.1], slate),
    box(prioritize, [2.4, 0.13, 0.67], [4.3, 0.14, 1.1], slate),
  ];
  const decision = box(strategy, [0.91, 0.17, 0.85], [1.75, 0.25, -0.75], gold);

  const milestone = [-3.7, 0, 3.7].map((x, index) => {
    const card = document(execute, x, 0.25, index === 1 ? paper : 0xb8c7cc);
    box(card, [2.2, 0.04, 0.24], [0, 0.081, 1.25], gold);
    return card;
  });
  box(execute, [8.1, 0.055, 0.085], [0, 0.06, 2.46], gold);
  const marker = box(execute, [0.26, 0.2, 0.44], [-3.7, 0.15, 2.46], gold);

  const scorecard = new THREE.Group();
  review.add(scorecard);
  box(scorecard, [8.8, 0.14, 4.65], [0, 0.04, 0], ink);
  const bars = Array.from({ length: 6 }, (_, i) => {
    const height = [0.65, 1.15, 0.82, 1.69, 0.94, 1.9][i];
    return { mesh: box(scorecard, [0.61, 1, 0.55], [-3.1 + i * 1.24, 0, 0.52], i % 2 ? gold : slate), height };
  });
  box(scorecard, [7.6, 0.025, 0.07], [0, 0.13, 1.2], paper);
  return { scene, workspace, groups: [diagnose, prioritize, execute, review], records, finding, priorityCards, decision, milestone, marker, bars };
}

interface Props {
  chapter: number;
  active: boolean;
  reduced: boolean;
}

export default function ExecutionScene({ chapter, active, reduced }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const state = useRef({ chapter, active, reduced });
  state.current = { chapter, active, reduced };

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const renderer = makeRenderer(element);
    const model = makeScene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 80);
    const goal = new THREE.Vector3();
    const focus = new THREE.Vector3(0, 0, 0);
    let frame = 0;
    let lastTime = 0;
    let chapterStart = 0;
    let lastChapter = -1;
    let dirty = true;
    let cameraReady = false;
    const resize = new ResizeObserver(() => {
      const { clientWidth: width, clientHeight: height } = element;
      if (!width || !height) return;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      dirty = true;
    });
    resize.observe(element);

    function draw(time: number) {
      frame = requestAnimationFrame(draw);
      const { chapter, active, reduced } = state.current;
      if (!active) return;
      if (chapter !== lastChapter) {
        lastChapter = chapter;
        chapterStart = time;
        dirty = true;
      }
      if (reduced ? !dirty : time - lastTime < 1000 / 28 && !dirty) return;
      lastTime = time;
      const progress = reduced ? 1 : Math.min(1, (time - chapterStart) / 1350);
      const reveal = 1 - (1 - progress) ** 3;
      model.groups.forEach((group, index) => { group.visible = index === chapter; });
      model.records.forEach((record, index) => {
        record.position.y = (1 - reveal) * (index === 1 ? 0.27 : 0.13);
        record.position.x = (index - 1) * (3.15 + (1 - reveal) * 0.46);
      });
      model.finding.scale.x = Math.max(0.001, reveal);
      model.priorityCards.forEach((card, index) => { card.position.x = (index ? 1 : -1) * (4.42 - reveal * 0.21); });
      model.decision.position.y = 0.24 + (1 - reveal) * 0.75;
      model.milestone.forEach((card, index) => { card.position.y = Math.max(0, 1 - progress * 2 + index * 0.28) * 0.38; });
      model.marker.position.x = -3.7 + reveal * 7.4;
      model.bars.forEach(({ mesh, height }) => {
        mesh.scale.y = Math.max(0.02, height * reveal);
        mesh.position.y = 0.12 + mesh.scale.y / 2;
      });
      const portrait = camera.aspect < 1.1;
      goal.set(portrait ? 8 : 7 + chapter * 0.75, portrait ? 15 : 12, portrait ? 15 : 11.5);
      camera.position.lerp(goal, cameraReady && !reduced ? 0.13 : 1);
      camera.lookAt(focus);
      model.workspace.rotation.y = -0.12 + 0.045 * chapter + (reduced ? 0 : Math.sin(time * 0.00105) * 0.035);
      renderer.render(model.scene, camera);
      cameraReady = true;
      dirty = false;
    }
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      model.scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          (object.material as THREE.Material).dispose();
        }
      });
      if (renderer instanceof THREE.WebGLRenderer) renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div className="execution-scene" ref={host} aria-hidden="true" />;
}
