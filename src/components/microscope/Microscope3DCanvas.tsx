import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  MICROSCOPE_3D_PART_IDS,
  Microscope3DPartId,
  ProjectedLabelPoint,
  resolveLabelOverlaps,
} from '../../engine/microscope3dLabels';
import {
  MicroscopeState,
  ObjectivePower,
} from '../../engine/microscopeEngine';

export type { Microscope3DPartId, ProjectedLabelPoint };

export interface Microscope3DCanvasHandle {
  resetCamera: () => void;
  hitTestPart: (clientX: number, clientY: number) => Microscope3DPartId | null;
}

export interface Microscope3DCanvasProps {
  state: MicroscopeState;
  /** Currently selected 3D part showing contextual directional controls */
  selectedPart: Microscope3DPartId | null;
  /** Which 3D parts should softly glow cyan/emerald to guide the next SOP step */
  highlightedParts: Microscope3DPartId[];
  /** Currently hovered 3D part while dragging an external tool (Lens Paper, Slide, Oil) */
  externalHoverPart: Microscope3DPartId | null;
  onSelectPart: (part: Microscope3DPartId | null) => void;
  onHoverPartChange?: (part: Microscope3DPartId | null) => void;
  /** Called directly on every rendered frame with projected 2D viewport coords of all 7 parts */
  onProjectedPositions?: (
    points: ProjectedLabelPoint[],
    containerWidth: number,
    containerHeight: number
  ) => void;
  /** Optional frosted-end specimen label (e.g. 'LC-20892') for cytogenetics slides */
  slideLabel?: string;
  /** Optional specimen mode ('cytogenetics' tints Giemsa smear patch subtly) */
  specimenMode?: 'microbiology' | 'cytogenetics';
}

const OBJECTIVE_ANGLE_MAP: Record<ObjectivePower, number> = {
  4: 0,
  10: Math.PI / 2,
  40: Math.PI,
  100: (3 * Math.PI) / 2,
};

const DEFAULT_CAM_POS_DESKTOP = new THREE.Vector3(4.15, 3.05, 5.65);
const DEFAULT_CAM_POS_MOBILE = new THREE.Vector3(4.85, 3.35, 6.85);
const DEFAULT_CAM_TARGET = new THREE.Vector3(0, 1.66, 0);

function getDefaultCameraPos(aspect: number): THREE.Vector3 {
  return aspect < 0.85 ? DEFAULT_CAM_POS_MOBILE : DEFAULT_CAM_POS_DESKTOP;
}

/**
 * Lightweight, 60-FPS 3D Compound Optical Microscope built with Three.js.
 * Zero-conflict touch UX: dragging empty background orbits smoothly; tapping any
 * 3D part selects it cleanly (without camera spin) so contextual directional
 * arrow controls pop up right next to the part. Projects all 7 interactive
 * anchor coordinates into 2D screen space in real time for floating HTML labels.
 */
export const Microscope3DCanvas = forwardRef<
  Microscope3DCanvasHandle,
  Microscope3DCanvasProps
>(function Microscope3DCanvas(
  {
    state,
    selectedPart,
    highlightedParts,
    externalHoverPart,
    onSelectPart,
    onHoverPartChange,
    onProjectedPositions,
    slideLabel,
    specimenMode = 'microbiology',
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);

  const callbacksRef = useRef({
    onSelectPart,
    onHoverPartChange,
    onProjectedPositions,
  });
  callbacksRef.current = {
    onSelectPart,
    onHoverPartChange,
    onProjectedPositions,
  };

  const latestStateRef = useRef(state);
  latestStateRef.current = state;

  const sceneHandlesRef = useRef<{
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    renderer: THREE.WebGLRenderer;
    interactables: THREE.Object3D[];
    partMaterials: Map<Microscope3DPartId, THREE.MeshStandardMaterial[]>;
    nosepieceGroup: THREE.Group;
    stageGroup: THREE.Group;
    slideGroup: THREE.Group;
    slideSmearMat: THREE.MeshStandardMaterial;
    oilDropMesh: THREE.Mesh;
    lampGlowMat: THREE.MeshStandardMaterial;
    lampPointLight: THREE.PointLight;
    powerSwitchMesh: THREE.Mesh;
    coarseKnobGroup: THREE.Group;
    fineKnobGroup: THREE.Group;
    lightDialMesh: THREE.Mesh;
    requestRender: () => void;
    targetTurretAngle: number;
    currentTurretAngle: number;
    targetStageY: number;
    currentStageY: number;
    targetSlideX: number;
    targetSlideZ: number;
  } | null>(null);

  useImperativeHandle(ref, () => ({
    resetCamera: () => {
      const h = sceneHandlesRef.current;
      if (!h) return;
      h.camera.position.copy(getDefaultCameraPos(h.camera.aspect));
      h.controls.target.copy(DEFAULT_CAM_TARGET);
      h.controls.update();
      h.requestRender();
    },
    hitTestPart: (clientX: number, clientY: number) => {
      const h = sceneHandlesRef.current;
      const el = containerRef.current;
      if (!h || !el) return null;
      const rect = el.getBoundingClientRect();
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        return null;
      }
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(ndc, h.camera);
      const hits = raycaster.intersectObjects(h.interactables, true);
      for (const hit of hits) {
        let obj: THREE.Object3D | null = hit.object;
        while (obj) {
          if (obj.userData?.partId) {
            return obj.userData.partId as Microscope3DPartId;
          }
          obj = obj.parent;
        }
      }
      return null;
    },
  }));

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const probeCanvas = document.createElement('canvas');
    const probeGl =
      probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!probeGl) {
      setWebglError(true);
      return;
    }
    const dbgInfo = probeGl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbgInfo
      ? String(probeGl.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL) || '')
      : '';
    const isSoftwareGl = /swiftshader|llvmpipe|software|mesa offscreen/i.test(
      rendererStr
    );

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.dataset.testid = 'microscope-3d-canvas';
    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const aspect = width / height;
    const camera = new THREE.PerspectiveCamera(36, aspect, 0.1, 40);
    camera.position.copy(getDefaultCameraPos(aspect));

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(DEFAULT_CAM_TARGET);
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 3.0;
    controls.maxDistance = 9.0;
    controls.minPolarAngle = 0.32;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.update();

    // Cleanroom three-point studio lighting
    const hemi = new THREE.HemisphereLight('#F8FAFC', '#CBD5E1', 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFFBF2', 1.45);
    keyLight.position.set(4.5, 6.5, 4.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#BAE6FD', 0.65);
    rimLight.position.set(-4, 3.5, -3.5);
    scene.add(rimLight);

    // Subtle floor contact shadow disc
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sCtx = shadowCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
      grad.addColorStop(0, 'rgba(15, 23, 42, 0.24)');
      grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.10)');
      grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 128, 128);
    }
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 3.4),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.004;
    scene.add(shadowPlane);

    // === COMPOSITE 3D COMPOUND MICROSCOPE ASSEMBLY ===
    const scopeGroup = new THREE.Group();
    scene.add(scopeGroup);

    const partMaterials = new Map<
      Microscope3DPartId,
      THREE.MeshStandardMaterial[]
    >();
    const registerPartMat = (
      partId: Microscope3DPartId,
      mat: THREE.MeshStandardMaterial
    ) => {
      const list = partMaterials.get(partId) ?? [];
      list.push(mat);
      partMaterials.set(partId, list);
      return mat;
    };
    const interactables: THREE.Object3D[] = [];
    const tagInteractable = (
      obj: THREE.Object3D,
      partId: Microscope3DPartId
    ) => {
      obj.userData.partId = partId;
      interactables.push(obj);
      return obj;
    };

    const partAnchors = new Map<Microscope3DPartId, THREE.Object3D>();
    const addAnchor = (
      partId: Microscope3DPartId,
      parent: THREE.Object3D,
      x: number,
      y: number,
      z: number
    ) => {
      const anchor = new THREE.Object3D();
      anchor.position.set(x, y, z);
      parent.add(anchor);
      partAnchors.set(partId, anchor);
    };

    const enamelWhiteMat = new THREE.MeshStandardMaterial({
      color: '#F1F5F9',
      roughness: 0.28,
      metalness: 0.08,
    });
    const darkAnodizedMat = new THREE.MeshStandardMaterial({
      color: '#1E293B',
      roughness: 0.36,
      metalness: 0.55,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: '#CBD5E1',
      roughness: 0.18,
      metalness: 0.88,
    });

    // 1. Ergonomic Base Chassis
    const baseMain = new THREE.Mesh(
      new THREE.BoxGeometry(1.56, 0.26, 2.08),
      enamelWhiteMat
    );
    baseMain.position.set(0, 0.15, 0.05);
    baseMain.castShadow = !isSoftwareGl;
    baseMain.receiveShadow = !isSoftwareGl;
    scopeGroup.add(baseMain);

    const baseTrim = new THREE.Mesh(
      new THREE.BoxGeometry(1.62, 0.06, 2.14),
      darkAnodizedMat
    );
    baseTrim.position.set(0, 0.04, 0.05);
    scopeGroup.add(baseTrim);

    // 2. Sub-stage LED Condenser Illuminator + Live Glow
    const lampHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.36, 0.12, 28),
      darkAnodizedMat
    );
    lampHousing.position.set(0, 0.33, 0.36);
    scopeGroup.add(lampHousing);

    const lampGlowMat = new THREE.MeshStandardMaterial({
      color: '#FEFCE8',
      emissive: new THREE.Color('#FDE68A'),
      emissiveIntensity: 0,
      roughness: 0.15,
    });
    const lampLens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.04, 28),
      lampGlowMat
    );
    lampLens.position.set(0, 0.4, 0.36);
    scopeGroup.add(lampLens);

    const lampPointLight = new THREE.PointLight('#FEF3C7', 0, 2.8);
    lampPointLight.position.set(0, 0.72, 0.36);
    scene.add(lampPointLight);

    // 3. Interactive 3D Rocker Power Switch (front-right base)
    const powerMat = registerPartMat(
      'power',
      new THREE.MeshStandardMaterial({
        color: '#EF4444',
        roughness: 0.35,
        metalness: 0.15,
      })
    );
    const powerSwitchMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.14, 0.26),
      powerMat
    );
    powerSwitchMesh.position.set(0.8, 0.18, 0.74);
    tagInteractable(powerSwitchMesh, 'power');
    scopeGroup.add(powerSwitchMesh);
    addAnchor('power', scopeGroup, 1.05, 0.2, 0.82);

    // 4. Interactive 3D Light Intensity Rheostat Dial (left base)
    const lightDialMat = registerPartMat(
      'light-dial',
      new THREE.MeshStandardMaterial({
        color: '#334155',
        roughness: 0.3,
        metalness: 0.6,
      })
    );
    const lightDialMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.16, 20),
      lightDialMat
    );
    lightDialMesh.rotation.z = Math.PI / 2;
    lightDialMesh.position.set(-0.82, 0.17, 0.56);
    tagInteractable(lightDialMesh, 'light-dial');
    scopeGroup.add(lightDialMesh);
    addAnchor('light-dial', scopeGroup, -1.08, 0.26, 0.62);

    // 5. Curved Ergonomic Arm
    const armPillar = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 1.85, 0.52),
      enamelWhiteMat
    );
    armPillar.position.set(0, 1.15, -0.66);
    armPillar.rotation.x = 0.08;
    armPillar.castShadow = !isSoftwareGl;
    scopeGroup.add(armPillar);

    const armUpperBridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.36, 1.24),
      enamelWhiteMat
    );
    armUpperBridge.position.set(0, 2.24, -0.14);
    armUpperBridge.castShadow = !isSoftwareGl;
    scopeGroup.add(armUpperBridge);

    const accentStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.41, 0.08, 0.54),
      new THREE.MeshStandardMaterial({
        color: '#0284C7',
        roughness: 0.3,
        metalness: 0.2,
      })
    );
    accentStripe.position.set(0, 1.65, -0.66);
    scopeGroup.add(accentStripe);

    // 6. Dual Coaxial Coarse & Fine Focus Knobs
    const coarseKnobGroup = new THREE.Group();
    coarseKnobGroup.position.set(0, 0.88, -0.64);
    const coarseMat = registerPartMat(
      'coarse-knob',
      new THREE.MeshStandardMaterial({
        color: '#334155',
        roughness: 0.38,
        metalness: 0.45,
      })
    );
    for (const side of [-1, 1]) {
      const coarseWheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.18, 24),
        coarseMat
      );
      coarseWheel.rotation.z = Math.PI / 2;
      coarseWheel.position.x = side * 0.3;
      tagInteractable(coarseWheel, 'coarse-knob');
      coarseKnobGroup.add(coarseWheel);
    }
    scopeGroup.add(coarseKnobGroup);
    addAnchor('coarse-knob', scopeGroup, 0.62, 1.16, -0.7);

    const fineKnobGroup = new THREE.Group();
    fineKnobGroup.position.set(0, 0.88, -0.64);
    const fineMat = registerPartMat(
      'fine-knob',
      new THREE.MeshStandardMaterial({
        color: '#94A3B8',
        roughness: 0.22,
        metalness: 0.78,
      })
    );
    for (const side of [-1, 1]) {
      const fineWheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.17, 20),
        fineMat
      );
      fineWheel.rotation.z = Math.PI / 2;
      fineWheel.position.x = side * 0.45;
      tagInteractable(fineWheel, 'fine-knob');
      fineKnobGroup.add(fineWheel);
    }
    scopeGroup.add(fineKnobGroup);
    addAnchor('fine-knob', scopeGroup, 0.84, 0.72, -0.62);

    // 7. Vertically Translating 3D Mechanical Stage + Glass Slide + Oil Drop
    const stageGroup = new THREE.Group();
    stageGroup.position.set(0, 1.02, 0.28);
    scopeGroup.add(stageGroup);

    const stageMat = registerPartMat(
      'stage',
      new THREE.MeshStandardMaterial({
        color: '#0F172A',
        roughness: 0.38,
        metalness: 0.55,
      })
    );
    const stagePlate = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 0.08, 1.24),
      stageMat
    );
    stagePlate.castShadow = !isSoftwareGl;
    stagePlate.receiveShadow = !isSoftwareGl;
    tagInteractable(stagePlate, 'stage');
    stageGroup.add(stagePlate);
    addAnchor('stage', stageGroup, -0.82, 0.12, 0.42);

    const apertureRing = new THREE.Mesh(
      new THREE.RingGeometry(0.14, 0.22, 24),
      chromeMat
    );
    apertureRing.rotation.x = -Math.PI / 2;
    apertureRing.position.set(0, 0.044, 0.08);
    stageGroup.add(apertureRing);

    for (const side of [-0.42, 0.42]) {
      const clip = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.025, 0.42),
        chromeMat
      );
      clip.position.set(side, 0.06, 0.04);
      stageGroup.add(clip);
    }

    const slideGroup = new THREE.Group();
    slideGroup.position.set(0, 0.056, 0.08);
    slideGroup.visible = false;
    stageGroup.add(slideGroup);

    const glassSlideMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.022, 0.34),
      new THREE.MeshPhysicalMaterial({
        color: '#E0F2FE',
        roughness: 0.08,
        transmission: 0.6,
        transparent: true,
        opacity: 0.85,
      })
    );
    tagInteractable(glassSlideMesh, 'stage');
    slideGroup.add(glassSlideMesh);

    const slideSmearMat = new THREE.MeshStandardMaterial({
      color: '#7C3AED',
      roughness: 0.45,
      transparent: true,
      opacity: 0.82,
    });
    const smearDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.008, 20),
      slideSmearMat
    );
    smearDisc.position.y = 0.015;
    slideGroup.add(smearDisc);

    const oilDropMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.048, 16, 12),
      new THREE.MeshStandardMaterial({
        color: '#F59E0B',
        roughness: 0.08,
        metalness: 0.1,
        transparent: true,
        opacity: 0.88,
      })
    );
    oilDropMesh.scale.set(1.2, 0.55, 1.2);
    oilDropMesh.position.set(0, 0.028, 0);
    oilDropMesh.visible = false;
    slideGroup.add(oilDropMesh);

    // Optional frosted end label strip displaying specimen accession ID (e.g. LC-20892)
    let labelCanvasTex: THREE.CanvasTexture | null = null;
    if (slideLabel) {
      const lblCanvas = document.createElement('canvas');
      lblCanvas.width = 256;
      lblCanvas.height = 128;
      const lctx = lblCanvas.getContext('2d');
      if (lctx) {
        lctx.fillStyle = '#F8FAFC';
        lctx.fillRect(0, 0, 256, 128);
        lctx.strokeStyle = '#94A3B8';
        lctx.lineWidth = 6;
        lctx.strokeRect(4, 4, 248, 120);
        lctx.fillStyle = '#0F172A';
        lctx.font = 'bold 42px ui-monospace, SFMono-Regular, monospace';
        lctx.textAlign = 'center';
        lctx.textBaseline = 'middle';
        lctx.fillText(slideLabel, 128, 54);
        lctx.fillStyle = '#475569';
        lctx.font = 'bold 22px system-ui, sans-serif';
        lctx.fillText('G-BAND', 128, 96);
      }
      labelCanvasTex = new THREE.CanvasTexture(lblCanvas);
      labelCanvasTex.colorSpace = THREE.SRGBColorSpace;
      const labelMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.008, 0.31),
        new THREE.MeshStandardMaterial({
          map: labelCanvasTex,
          roughness: 0.65,
        })
      );
      labelMesh.position.set(-0.31, 0.015, 0);
      slideGroup.add(labelMesh);
    }

    // 8. Interactive 3D Revolving Objective Nosepiece Turret (4x, 10x, 40x, 100x Oil)
    const nosepieceGroup = new THREE.Group();
    nosepieceGroup.position.set(0, 2.02, 0.36);
    scopeGroup.add(nosepieceGroup);

    const turretMat = registerPartMat(
      'nosepiece',
      new THREE.MeshStandardMaterial({
        color: '#334155',
        roughness: 0.28,
        metalness: 0.72,
      })
    );
    const turretDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.4, 0.14, 28),
      turretMat
    );
    tagInteractable(turretDisc, 'nosepiece');
    nosepieceGroup.add(turretDisc);
    addAnchor('nosepiece', scopeGroup, -0.78, 1.96, 0.42);

    const objectiveSpecs: Array<{
      power: ObjectivePower;
      angle: number;
      length: number;
      bandColor: string;
    }> = [
      { power: 4, angle: 0, length: 0.34, bandColor: '#EF4444' },
      { power: 10, angle: -Math.PI / 2, length: 0.44, bandColor: '#FACC15' },
      { power: 40, angle: -Math.PI, length: 0.54, bandColor: '#3B82F6' },
      {
        power: 100,
        angle: -(3 * Math.PI) / 2,
        length: 0.62,
        bandColor: '#F8FAFC',
      },
    ];

    for (const objSpec of objectiveSpecs) {
      const barrelGroup = new THREE.Group();
      const radialOffset = 0.24;
      barrelGroup.position.set(
        Math.sin(objSpec.angle) * radialOffset,
        -0.06,
        Math.cos(objSpec.angle) * radialOffset
      );
      barrelGroup.rotation.z = -Math.sin(objSpec.angle) * 0.16;
      barrelGroup.rotation.x = Math.cos(objSpec.angle) * 0.16;

      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.056, objSpec.length, 18),
        chromeMat
      );
      barrel.position.y = -objSpec.length / 2;
      tagInteractable(barrel, 'nosepiece');
      barrelGroup.add(barrel);

      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.072, 0.072, 0.055, 18),
        new THREE.MeshStandardMaterial({
          color: objSpec.bandColor,
          roughness: 0.25,
          metalness: 0.2,
        })
      );
      band.position.y = -objSpec.length * 0.42;
      tagInteractable(band, 'nosepiece');
      barrelGroup.add(band);

      nosepieceGroup.add(barrelGroup);
    }

    // 9. Binocular Optical Head + Angled 10x Ocular Eyepiece Tubes
    const headBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.34, 0.32, 24),
      enamelWhiteMat
    );
    headBase.position.set(0, 2.52, 0.22);
    scopeGroup.add(headBase);

    const headPrism = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.32, 0.58),
      enamelWhiteMat
    );
    headPrism.position.set(0, 2.74, 0.14);
    headPrism.rotation.x = -0.35;
    scopeGroup.add(headPrism);

    const ocularMat = registerPartMat(
      'ocular',
      new THREE.MeshStandardMaterial({
        color: '#0F172A',
        roughness: 0.25,
        metalness: 0.65,
      })
    );
    for (const side of [-0.22, 0.22]) {
      const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.095, 0.62, 20),
        ocularMat
      );
      tube.position.set(side, 3.04, 0.44);
      tube.rotation.x = 0.62;
      tagInteractable(tube, 'ocular');
      scopeGroup.add(tube);

      const glassRim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.088, 0.088, 0.04, 20),
        new THREE.MeshStandardMaterial({
          color: '#38BDF8',
          roughness: 0.1,
          metalness: 0.2,
          emissive: new THREE.Color('#0284C7'),
          emissiveIntensity: 0.28,
        })
      );
      glassRim.position.set(side, 3.3, 0.62);
      glassRim.rotation.x = 0.62;
      tagInteractable(glassRim, 'ocular');
      scopeGroup.add(glassRim);
    }
    addAnchor('ocular', scopeGroup, 0.52, 3.22, 0.55);

    // === ON-DEMAND RENDER LOOP + REAL-TIME 3D->2D LABEL PROJECTION ===
    let rafId: number | null = null;
    let disposed = false;
    let fenceWait: number | null = null;
    let needsRender = true;
    const projVec = new THREE.Vector3();

    const emitProjectedLabels = () => {
      const cb = callbacksRef.current.onProjectedPositions;
      if (!cb) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;

      scopeGroup.updateWorldMatrix(true, true);
      const raw: ProjectedLabelPoint[] = MICROSCOPE_3D_PART_IDS.map((partId) => {
        const anchor = partAnchors.get(partId);
        if (!anchor) return { partId, x: 0, y: 0, visible: false };
        anchor.getWorldPosition(projVec);
        projVec.project(camera);
        return {
          partId,
          x: (projVec.x * 0.5 + 0.5) * w,
          y: (-projVec.y * 0.5 + 0.5) * h,
          visible: projVec.z >= -1 && projVec.z <= 1,
        };
      });

      const separated = resolveLabelOverlaps(raw, w, h, 30, 118);
      cb(separated, w, h);
    };

    const afterDraw = (cb: () => void) => {
      if (!isSoftwareGl) {
        cb();
        return;
      }
      const gl = renderer.getContext();
      if (!(gl instanceof WebGL2RenderingContext)) {
        fenceWait = window.setTimeout(cb, 24);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync
          ? gl.clientWaitSync(sync, 0, 0)
          : gl.ALREADY_SIGNALED;
        if (status === gl.TIMEOUT_EXPIRED) {
          fenceWait = window.setTimeout(poll, 16);
        } else {
          if (sync) gl.deleteSync(sync);
          cb();
        }
      };
      fenceWait = window.setTimeout(poll, 12);
    };

    const handles = {
      camera,
      controls,
      renderer,
      interactables,
      partMaterials,
      nosepieceGroup,
      stageGroup,
      slideGroup,
      slideSmearMat,
      oilDropMesh,
      lampGlowMat,
      lampPointLight,
      powerSwitchMesh,
      coarseKnobGroup,
      fineKnobGroup,
      lightDialMesh,
      requestRender: () => {},
      targetTurretAngle: OBJECTIVE_ANGLE_MAP[latestStateRef.current.objective],
      currentTurretAngle: OBJECTIVE_ANGLE_MAP[latestStateRef.current.objective],
      targetStageY: 0.92 + (latestStateRef.current.coarseFocus / 100) * 0.42,
      currentStageY: 0.92 + (latestStateRef.current.coarseFocus / 100) * 0.42,
      targetSlideX: latestStateRef.current.stageX * 0.16,
      targetSlideZ: 0.08 + latestStateRef.current.stageY * 0.14,
    };

    const drawFrame = () => {
      rafId = null;
      if (disposed) return;

      let animating = false;
      const angleDiff = handles.targetTurretAngle - handles.currentTurretAngle;
      if (Math.abs(angleDiff) > 0.008) {
        handles.currentTurretAngle += angleDiff * 0.22;
        animating = true;
      } else {
        handles.currentTurretAngle = handles.targetTurretAngle;
      }
      nosepieceGroup.rotation.y = handles.currentTurretAngle;

      const stageDiff = handles.targetStageY - handles.currentStageY;
      if (Math.abs(stageDiff) > 0.003) {
        handles.currentStageY += stageDiff * 0.28;
        animating = true;
      } else {
        handles.currentStageY = handles.targetStageY;
      }
      stageGroup.position.y = handles.currentStageY;

      const sxDiff = handles.targetSlideX - slideGroup.position.x;
      const szDiff = handles.targetSlideZ - slideGroup.position.z;
      if (Math.abs(sxDiff) > 0.002 || Math.abs(szDiff) > 0.002) {
        slideGroup.position.x += sxDiff * 0.3;
        slideGroup.position.z += szDiff * 0.3;
        animating = true;
      } else {
        slideGroup.position.x = handles.targetSlideX;
        slideGroup.position.z = handles.targetSlideZ;
      }

      controls.update();
      renderer.render(scene, camera);
      emitProjectedLabels();

      if (animating || needsRender) {
        needsRender = false;
        afterDraw(() => {
          if (!disposed && animating) {
            requestRender();
          }
        });
      }
    };

    const requestRender = () => {
      if (disposed) return;
      needsRender = true;
      if (rafId === null) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    handles.requestRender = requestRender;
    sceneHandlesRef.current = handles;

    controls.addEventListener('change', requestRender);

    // ZERO-CONFLICT POINTER HANDLER:
    // - Drag empty background -> OrbitControls rotates microscope smoothly
    // - Tap any 3D part -> Select that part cleanly (controls paused during part tap!)
    // - Tap empty background -> Dismiss active contextual control popover
    const raycaster = new THREE.Raycaster();
    let pointerDownPart: Microscope3DPartId | null = null;
    let pointerDownXY = { x: 0, y: 0 };

    const pickPart = (
      clientX: number,
      clientY: number
    ): Microscope3DPartId | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(interactables, true);
      for (const hit of hits) {
        let obj: THREE.Object3D | null = hit.object;
        while (obj) {
          if (obj.userData?.partId)
            return obj.userData.partId as Microscope3DPartId;
          obj = obj.parent;
        }
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      const hit = pickPart(e.clientX, e.clientY);
      pointerDownPart = hit;
      pointerDownXY = { x: e.clientX, y: e.clientY };
      // Pause OrbitControls when touching a 3D part so tapping never spins the camera!
      if (hit) {
        controls.enabled = false;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const hovered = pickPart(e.clientX, e.clientY);
      renderer.domElement.style.cursor = hovered ? 'pointer' : 'grab';
      callbacksRef.current.onHoverPartChange?.(hovered);
    };

    const onPointerUp = (e: PointerEvent) => {
      controls.enabled = true;
      const dist = Math.hypot(
        e.clientX - pointerDownXY.x,
        e.clientY - pointerDownXY.y
      );
      if (dist < 12) {
        if (pointerDownPart) {
          callbacksRef.current.onSelectPart(pointerDownPart);
        } else {
          callbacksRef.current.onSelectPart(null);
        }
      }
      pointerDownPart = null;
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const resizeObs = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, Math.round(entry.contentRect.width));
        const h = Math.max(1, Math.round(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      }
    });
    resizeObs.observe(container);

    requestRender();

    const disposeMaterial = (material: THREE.Material) => {
      const matRecord = material as unknown as Record<string, unknown>;
      for (const value of Object.values(matRecord)) {
        if (value instanceof THREE.Texture) {
          value.dispose();
        }
      }
      material.dispose();
    };

    return () => {
      disposed = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (fenceWait !== null) window.clearTimeout(fenceWait);
      resizeObs.disconnect();
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);

      scene.traverse((obj) => {
        if (
          obj instanceof THREE.Mesh ||
          obj instanceof THREE.Line ||
          obj instanceof THREE.Points
        ) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach(disposeMaterial);
          } else if (obj.material) {
            disposeMaterial(obj.material);
          }
        }
      });
      scene.clear();

      envTex.dispose();
      pmrem.dispose();
      shadowTex.dispose();
      labelCanvasTex?.dispose();
      renderer.renderLists?.dispose();
      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {
        // Ignore if context was already lost
      }
      renderer.domElement.remove();
      sceneHandlesRef.current = null;
    };
  }, [slideLabel]);

  // Synchronize React microscope state, selection highlight, & SOP glow onto 3D meshes
  useEffect(() => {
    const h = sceneHandlesRef.current;
    if (!h) return;

    h.targetTurretAngle = OBJECTIVE_ANGLE_MAP[state.objective];
    h.targetStageY =
      0.92 +
      (state.coarseFocus / 100) * 0.42 +
      ((state.fineFocus - 50) / 100) * 0.04;
    h.targetSlideX = state.stageX * 0.16;
    h.targetSlideZ = 0.08 + state.stageY * 0.14;

    h.coarseKnobGroup.rotation.x = (state.coarseFocus / 100) * Math.PI * 3;
    h.fineKnobGroup.rotation.x = (state.fineFocus / 100) * Math.PI * 5;
    h.lightDialMesh.rotation.x = (state.illuminationPct / 100) * Math.PI * 2;

    h.powerSwitchMesh.rotation.x = state.powerOn ? 0.25 : -0.25;
    const lampStrength = state.powerOn
      ? Math.max(0.25, (state.illuminationPct / 100) * 2.2)
      : 0;
    h.lampGlowMat.emissiveIntensity = lampStrength;
    h.lampPointLight.intensity = lampStrength * 0.9;

    h.slideGroup.visible = state.slideMounted;
    h.slideSmearMat.color.set(
      specimenMode === 'cytogenetics'
        ? '#6D28D9'
        : state.stainApplied === 'lpcb'
          ? '#2563EB'
          : state.stainApplied === 'gram'
            ? state.stainingOutcome?.overDecolorized
              ? '#EC4899'
              : '#7C3AED'
            : '#94A3B8'
    );
    h.oilDropMesh.visible = state.slideMounted && state.oilApplied;

    h.partMaterials.forEach((mats, partId) => {
      const isHoveredDrop = externalHoverPart === partId;
      const isSelected = selectedPart === partId;
      const isHighlighted = highlightedParts.includes(partId);
      for (const m of mats) {
        if (isHoveredDrop) {
          m.emissive.set('#10B981');
          m.emissiveIntensity = 0.8;
        } else if (isSelected) {
          m.emissive.set('#0EA5E9');
          m.emissiveIntensity = 0.62;
        } else if (isHighlighted) {
          m.emissive.set('#06B6D4');
          m.emissiveIntensity = 0.4;
        } else if (partId === 'power' && state.powerOn) {
          m.emissive.set('#10B981');
          m.emissiveIntensity = 0.34;
        } else {
          m.emissive.set('#000000');
          m.emissiveIntensity = 0;
        }
      }
    });

    h.requestRender();
  }, [state, selectedPart, highlightedParts, externalHoverPart, specimenMode]);

  if (webglError) {
    return (
      <div className="w-full h-full flex items-center justify-center text-slate-600 text-sm font-bold">
        WebGL 3D Microscope unavailable in this browser context.
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      data-testid="microscope-3d-viewport"
      className="w-full h-full relative touch-none select-none"
    />
  );
});
