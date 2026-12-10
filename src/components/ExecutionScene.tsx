import { useEffect, useRef } from "react";
import * as THREE from "three";
import { SVGRenderer } from "three/addons/renderers/SVGRenderer.js";

const gold = 0xd9b580;
const slate = 0x527087;
const ink = 0x20364e;
const ivory = 0xe1dfd4;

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
  box(workspace, [11.7, 0.55, 7.35], [0, -0.32, 0], ink).renderOrder = -3;
  box(workspace, [11.6, 0.07, 7.25], [0, -0.06, 0], gold).renderOrder = -2;
  box(workspace, [11.14, 0.1, 6.8], [0, 0.03, 0], 0x334c61).renderOrder = -1;

  function rail(a: THREE.Vector3, b: THREE.Vector3, width: number, color: number) {
    const center = a.clone().lerp(b, 0.5);
    const segment = box(workspace, [a.distanceTo(b), 0.09, width], [center.x, center.y, center.z], color);
    segment.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
    return segment;
  }

  const stops = [
    [-4.3, 0], [-2.3, 0], [-0.7, -1.95], [-0.7, 1.9],
    [1.7, -1.95], [1.7, 1.9], [3.8, -1.95], [3.8, 0], [3.8, 1.9],
  ].map(([x, z]) => new THREE.Vector3(x, 0.17, z));
  const links = [[0, 1], [1, 2], [1, 3], [2, 4], [3, 5], [4, 6], [4, 7], [5, 7], [5, 8], [6, 7], [7, 8]];
  links.forEach(([a, b]) => rail(stops[a], stops[b], 0.19, ink));

  const plannedRoute = [0, 1, 2, 4, 6, 7, 8].map((index) => stops[index]);
  const segments = plannedRoute.slice(1).map((end, index) => rail(
    plannedRoute[index].clone().add(new THREE.Vector3(0, 0.065, 0)),
    end.clone().add(new THREE.Vector3(0, 0.065, 0)),
    0.097, gold,
  ));
  const route = new THREE.CurvePath<THREE.Vector3>();
  plannedRoute.slice(1).forEach((end, index) => route.add(new THREE.LineCurve3(plannedRoute[index], end)));

  stops.forEach(({ x, z }, index) => {
    box(workspace, [0.45, 0.12, 0.45], [x, 0.24, z], gold);
    box(workspace, [0.34, 0.18, 0.34], [x, 0.36, z], index === 0 ? ivory : slate);
  });

  const markers = [6, 7, 8].map((index) => {
    const { x, z } = stops[index];
    return box(workspace, [0.31, 0.4, 0.31], [x, 0.45, z], 0x78b799);
  });
  const cursor = box(workspace, [0.36, 0.13, 0.24], [0, 0.55, 0], ivory);
  const alert = box(workspace, [0.31, 0.31, 0.31], [stops[1].x, 0.55, stops[1].z], 0xc96d45);
  return { scene, workspace, segments, route, cursor, markers, alert };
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
    const focus = new THREE.Vector3(0, 0, 0.85);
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
      if (!dirty && (reduced || time - chapterStart > 1600 || time - lastTime < 1000 / 28)) return;
      lastTime = time;
      const progress = reduced ? 1 : Math.min(1, (time - chapterStart) / 1350);
      const reveal = 1 - (1 - progress) ** 3;
      model.segments.forEach((segment, index) => {
        segment.visible = chapter > 0 && (chapter !== 1 || index < Math.ceil(reveal * model.segments.length));
      });
      model.alert.visible = chapter === 0;
      model.cursor.visible = chapter === 2;
      if (chapter === 2) {
        const point = model.route.getPointAt(reveal);
        const direction = model.route.getTangentAt(Math.min(reveal, 0.9999));
        model.cursor.position.set(point.x, 0.53, point.z);
        model.cursor.rotation.y = -Math.atan2(direction.z, direction.x);
      }
      model.markers.forEach((marker, index) => {
        const amount = Math.max(0.02, Math.min(1, reveal * 1.4 - index * 0.18));
        marker.visible = chapter === 3;
        marker.scale.y = amount;
        marker.position.y = 0.45 + 0.2 * amount;
      });
      const portrait = camera.aspect < 1.1;
      goal.set(portrait ? 9 : 6.5 + chapter * 0.6, portrait ? 18 : 13.5, portrait ? 19 : 12.5);
      camera.position.lerp(goal, cameraReady && !reduced ? 0.13 : 1);
      camera.lookAt(focus);
      model.workspace.rotation.y = -0.12 + 0.045 * chapter + (reduced ? 0 : (1 - reveal) * 0.08);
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
