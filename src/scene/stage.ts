import {
  AmbientLight,
  BoxGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  WebGLRenderer,
} from 'three';
import { clamp, easeInOut, easeOut, lerp, smoothStep, vectorFromTuple } from './math.ts';
import {
  ASSEMBLED_END,
  EXPLODED_END,
  HANDOFF_END,
  INTRO_END,
  rangeProgress,
} from './reveal.ts';
import type {
  PresentationState,
  RenderMode,
  SceneRevealPhase,
  VectorTuple,
} from './types.ts';

type ToneMaterial = {
  material: MeshStandardMaterial | MeshBasicMaterial;
  dark: Color;
  light: Color;
  darkOpacity: number;
  lightOpacity: number;
};

type LineTone = {
  material: LineBasicMaterial;
  dark: Color;
  light: Color;
  darkOpacity: number;
  lightOpacity: number;
};

type SignalBar = {
  mesh: Mesh<BoxGeometry, MeshBasicMaterial>;
  baseHeight: number;
  index: number;
};

type OrbitDot = {
  mesh: Mesh<SphereGeometry, MeshBasicMaterial>;
  angle: number;
  radius: number;
  speed: number;
};

type DevicePose = {
  position: VectorTuple;
  rotation: VectorTuple;
  scale: number;
};

type CameraPose = {
  position: VectorTuple;
  lookAt: VectorTuple;
  fov: number;
  canvasOpacity: number;
};

type AssemblyPose = {
  position: VectorTuple;
  rotation: VectorTuple;
};

const DARK_BG = new Color('#0b1318');
const LIGHT_BG = new Color('#eef3f4');

const INTRO_CAMERA: CameraPose = {
  position: [12, 6, 326],
  lookAt: [54, 2, -4],
  fov: 19.2,
  canvasOpacity: 0.08,
};

const ASSEMBLED_CAMERA: CameraPose = {
  position: [18, 10, 274],
  lookAt: [52, -1, -4],
  fov: 24.6,
  canvasOpacity: 0.84,
};

const EXPLODED_CAMERA: CameraPose = {
  position: [2, 18, 336],
  lookAt: [50, -1, -6],
  fov: 33.4,
  canvasOpacity: 0.8,
};

const ATLAS_CAMERA: CameraPose = {
  position: [-22, 28, 414],
  lookAt: [36, 12, -14],
  fov: 39.2,
  canvasOpacity: 0.22,
};

const INTRO_DEVICE: DevicePose = {
  position: [82, 10, -18],
  rotation: [0.02, -0.02, 0],
  scale: 0.5,
};

const ASSEMBLED_DEVICE: DevicePose = {
  position: [78, -1, -10],
  rotation: [0.14, -0.22, 0.03],
  scale: 0.78,
};

const EXPLODED_DEVICE: DevicePose = {
  position: [72, -5, -8],
  rotation: [0.34, 0.02, -0.12],
  scale: 0.86,
};

const ATLAS_DEVICE: DevicePose = {
  position: [92, 18, -18],
  rotation: [0.16, 0.12, 0.04],
  scale: 0.82,
};

const REST_ASSEMBLY: AssemblyPose = {
  position: [0, 0, 0],
  rotation: [0, 0, 0],
};

const BASE_EXPLODED: AssemblyPose = {
  position: [0, 3, -8],
  rotation: [0.03, 0.02, -0.01],
};

const BASE_ATLAS: AssemblyPose = {
  position: [0, 6, -12],
  rotation: [0.02, 0.02, 0],
};

const OUTER_EXPLODED: AssemblyPose = {
  position: [18, -10, 24],
  rotation: [0.18, 0.28, 0.1],
};

const OUTER_ATLAS: AssemblyPose = {
  position: [10, -4, 10],
  rotation: [0.06, 0.12, 0.04],
};

const INNER_EXPLODED: AssemblyPose = {
  position: [-16, 8, 14],
  rotation: [-0.08, -0.22, -0.08],
};

const INNER_ATLAS: AssemblyPose = {
  position: [-6, 4, 6],
  rotation: [-0.02, -0.08, -0.04],
};

const CORE_EXPLODED: AssemblyPose = {
  position: [0, -2, 6],
  rotation: [0.04, 0.08, 0.02],
};

const CORE_ATLAS: AssemblyPose = {
  position: [0, 0, 2],
  rotation: [0.02, 0.04, 0],
};

const POINTER_EXPLODED: AssemblyPose = {
  position: [28, -14, 34],
  rotation: [0.1, 0.14, 0.28],
};

const POINTER_ATLAS: AssemblyPose = {
  position: [8, -8, 14],
  rotation: [0.02, 0.06, 0.14],
};

export class StageRenderer {
  readonly scene = new Scene();

  readonly camera = new PerspectiveCamera(30, 1, 0.1, 1200);

  readonly renderer = new WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });

  private readonly background = DARK_BG.clone();

  private readonly ambientLight = new AmbientLight('#ffffff', 1.08);

  private readonly keyLight = new DirectionalLight('#eff7ff', 1.34);

  private readonly rimLight = new DirectionalLight('#9de8ff', 0.76);

  private readonly stageGroup = new Group();

  private readonly deviceRoot = new Group();

  private readonly baseFrame = new Group();

  private readonly outerGimbal = new Group();

  private readonly innerGimbal = new Group();

  private readonly coreModule = new Group();

  private readonly pointerAssembly = new Group();

  private readonly accentArcs: Group[] = [];

  private readonly signalBars: SignalBar[] = [];

  private readonly orbitDots: OrbitDot[] = [];

  private readonly toneMaterials: ToneMaterial[] = [];

  private readonly lineTones: LineTone[] = [];

  private readonly anchors = new Map<string, Object3D>();

  private readonly tempVector = new Vector3();

  private width = 1;

  private height = 1;

  private compact = false;

  constructor() {
    if (!this.renderer.getContext()) {
      throw new Error('WebGL context could not be created.');
    }

    this.renderer.domElement.className = 'engine-canvas';
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
    this.renderer.setClearColor(this.background);
    this.renderer.domElement.style.opacity = `${INTRO_CAMERA.canvasOpacity}`;

    this.keyLight.position.set(-34, 48, 118);
    this.rimLight.position.set(94, 12, 72);

    this.scene.background = this.background;
    this.scene.add(this.ambientLight, this.keyLight, this.rimLight, this.stageGroup);
    this.stageGroup.add(this.deviceRoot);

    this.buildDevice();
  }

  mount(root: HTMLElement) {
    root.append(this.renderer.domElement);
  }

  resize(viewport: { width: number; height: number }) {
    this.width = Math.max(1, Math.floor(viewport.width));
    this.height = Math.max(1, Math.floor(viewport.height));
    this.compact = this.width < 920;

    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height, false);
  }

  update(
    progress: number,
    time: number,
    presentation: PresentationState,
    mode: RenderMode,
    reveal: SceneRevealPhase,
  ) {
    const intro = easeOut(presentation.intro);
    const overlay = easeOut(presentation.overlay);
    const motion = mode.reducedMotion ? 0 : 1;
    const handoff = easeInOut(rangeProgress(INTRO_END, ASSEMBLED_END, progress));
    const exploded = easeInOut(rangeProgress(ASSEMBLED_END, EXPLODED_END, progress));
    const atlas = easeInOut(rangeProgress(EXPLODED_END, 1, progress));
    const lightBlend = smoothStep(0.44, 0.66, progress);
    const modularBlend = smoothStep(EXPLODED_END, 0.94, progress);
    const earlyPhase = reveal === 'intro2d' || reveal === 'handoff';

    this.updateBackground(lightBlend);
    this.updateCamera(progress, handoff, exploded, atlas, motion);
    this.updateDevicePose(progress, handoff, exploded, atlas, intro, motion);
    this.updateAssemblies(time, handoff, exploded, atlas, motion);
    this.updateSignal(time, intro, overlay, motion, lightBlend, modularBlend);
    this.updateMaterialTones(lightBlend, atlas);
    this.renderer.domElement.style.opacity = `${this.resolveCanvasOpacity(
      progress,
      handoff,
      exploded,
      atlas,
      earlyPhase,
    )}`;
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  project(object: Object3D) {
    object.getWorldPosition(this.tempVector);
    this.tempVector.project(this.camera);

    return {
      x: (this.tempVector.x * 0.5 + 0.5) * this.width,
      y: (-this.tempVector.y * 0.5 + 0.5) * this.height,
    };
  }

  getAnchorEntries() {
    return [...this.anchors.entries()].map(([id, anchor]) => ({ id, anchor }));
  }

  dispose() {
    this.renderer.dispose();
  }

  private buildDevice() {
    this.buildBaseFrame(this.baseFrame);
    this.buildOuterGimbal(this.outerGimbal);
    this.buildInnerGimbal(this.innerGimbal);
    this.buildCoreModule(this.coreModule);
    this.buildPointerAssembly(this.pointerAssembly);
    this.deviceRoot.add(
      this.baseFrame,
      this.outerGimbal,
      this.innerGimbal,
      this.coreModule,
      this.pointerAssembly,
    );
  }

  private buildBaseFrame(group: Group) {
    const leftPillar = this.createBox([18, 172, 20], '#121f27', '#d5dde1', 0.54, 0.08);
    const rightPillar = this.createBox([18, 172, 20], '#121f27', '#d5dde1', 0.54, 0.08);
    const leftRail = this.createBox([6, 154, 10], '#273740', '#d2dce1', 0.32, 0.08);
    const rightRail = this.createBox([6, 154, 10], '#273740', '#d2dce1', 0.32, 0.08);
    const topBridge = this.createBox([248, 14, 20], '#16242c', '#dce4e8', 0.42, 0.08);
    const serviceBridge = this.createBox([188, 8, 12], '#22323a', '#d7e0e4', 0.24, 0.08);
    const baseBeam = this.createBox([214, 18, 24], '#18262e', '#dde5e8', 0.4, 0.08);
    const baseDeck = this.createBox([154, 18, 38], '#111b21', '#d4dde2', 0.3, 0.08);
    const deckPlate = this.createBox([120, 8, 30], '#293842', '#cdd8de', 0.18, 0.08);
    const cradle = this.createTorus(96, 2.4, '#152229', '#d6e0e5', 0.3, 0.08);
    const leftStrut = this.createBox([8, 148, 8], '#23343c', '#d3dde1', 0.28, 0.08);
    const rightStrut = this.createBox([8, 148, 8], '#23343c', '#d3dde1', 0.28, 0.08);
    const centralColumn = this.createBox([26, 64, 18], '#0f181d', '#d5dde1', 0.46, 0.08);
    const track = this.createBox([132, 6, 12], '#263842', '#cfd8dd', 0.24, 0.08);
    const footLeft = this.createBox([40, 42, 30], '#223039', '#d6dfe4', 0.36, 0.08);
    const footRight = this.createBox([40, 42, 30], '#223039', '#d6dfe4', 0.36, 0.08);
    const padLeft = this.createBox([58, 10, 34], '#10191e', '#cfd8dd', 0.18, 0.08);
    const padRight = this.createBox([58, 10, 34], '#10191e', '#cfd8dd', 0.18, 0.08);
    const pivotHousingLeft = this.createBox([30, 36, 28], '#101a1f', '#d7e0e5', 0.42, 0.08);
    const pivotHousingRight = this.createBox([30, 36, 28], '#101a1f', '#d7e0e5', 0.42, 0.08);
    const pivotLeft = this.createSolidCylinder(7.5, 26, '#1a2932', '#d5dfe3', 0.78, 0.08);
    const pivotRight = this.createSolidCylinder(7.5, 26, '#1a2932', '#d5dfe3', 0.78, 0.08);

    leftPillar.position.set(-120, 22, -26);
    leftPillar.rotation.z = -0.09;
    rightPillar.position.set(120, 22, -26);
    rightPillar.rotation.z = 0.09;
    leftRail.position.set(-102, 28, -8);
    rightRail.position.set(102, 28, -8);
    topBridge.position.set(0, -96, -24);
    serviceBridge.position.set(0, 118, -20);
    baseBeam.position.set(0, 142, -24);
    baseDeck.position.set(0, 178, -24);
    deckPlate.position.set(0, 166, -8);
    cradle.position.set(0, 18, -10);
    cradle.rotation.x = Math.PI / 2;
    leftStrut.position.set(-78, 18, -6);
    leftStrut.rotation.z = -0.44;
    rightStrut.position.set(78, 18, -6);
    rightStrut.rotation.z = 0.44;
    centralColumn.position.set(0, 108, -30);
    track.position.set(0, 188, -8);
    footLeft.position.set(-88, 176, -28);
    footLeft.rotation.z = -0.06;
    footRight.position.set(88, 176, -28);
    footRight.rotation.z = 0.06;
    padLeft.position.set(-88, 198, -30);
    padRight.position.set(88, 198, -30);
    pivotHousingLeft.position.set(-156, 0, -8);
    pivotHousingRight.position.set(156, 0, -8);
    pivotLeft.rotation.x = Math.PI / 2;
    pivotLeft.position.set(-156, 0, -4);
    pivotRight.rotation.x = Math.PI / 2;
    pivotRight.position.set(156, 0, -4);

    group.add(
      leftPillar,
      rightPillar,
      leftRail,
      rightRail,
      topBridge,
      serviceBridge,
      baseBeam,
      baseDeck,
      deckPlate,
      cradle,
      leftStrut,
      rightStrut,
      centralColumn,
      track,
      footLeft,
      footRight,
      padLeft,
      padRight,
      pivotHousingLeft,
      pivotHousingRight,
      pivotLeft,
      pivotRight,
    );

    for (const side of [-1, 1] as const) {
      const brace = this.createBox([6, 92, 8], '#24343d', '#d0dae0', 0.2, 0.08);
      const supportBrace = this.createBox([4, 70, 6], '#2c3f49', '#ced9de', 0.14, 0.08);
      const topClamp = this.createBox([30, 20, 18], '#1a2830', '#dce4e8', 0.32, 0.08);

      brace.position.set(side * 54, 134, -10);
      brace.rotation.z = side * 0.74;
      supportBrace.position.set(side * 26, 148, -28);
      supportBrace.rotation.z = side * 0.46;
      topClamp.position.set(side * 92, -78, -22);
      topClamp.rotation.z = side * 0.1;

      group.add(brace, supportBrace, topClamp);
    }

    this.createAnchor(group, 'base-stand-right', [98, 86, -6]);
    this.createAnchor(group, 'base-stand-left', [-98, 86, -6]);
    this.createAnchor(group, 'polar-axis-right', [36, -94, 10]);
    this.createAnchor(group, 'polar-axis-left', [-36, 104, -2]);
  }

  private buildOuterGimbal(group: Group) {
    const primary = this.createTorus(156, 5.2, '#0f1a20', '#dce4e8', 0.34, 0.08);
    const track = this.createTorus(145, 2.4, '#25363f', '#cdd9de', 0.18, 0.08);
    const innerTrack = this.createTorus(132, 1.1, '#324752', '#cad6dc', 0.12, 0.08);
    const accent = this.createGlowTorus(162, 1.0, '#f2c782', 0.46, 0.08, 0.1);
    const pivotHousingLeft = this.createBox([32, 38, 30], '#121c22', '#d7e0e5', 0.3, 0.08);
    const pivotHousingRight = this.createBox([32, 38, 30], '#121c22', '#d7e0e5', 0.3, 0.08);
    const pivotLeft = this.createSolidCylinder(9, 26, '#1f2e36', '#d4dde2', 0.76, 0.08);
    const pivotRight = this.createSolidCylinder(9, 26, '#1f2e36', '#d4dde2', 0.76, 0.08);
    const topClamp = this.createBox([42, 14, 18], '#18262d', '#dce5e9', 0.28, 0.08);
    const lowerClamp = this.createBox([34, 10, 16], '#22333b', '#d2dce1', 0.18, 0.08);
    const northBrace = this.createBox([90, 6, 8], '#22343d', '#d1dbe0', 0.14, 0.08);
    const southBrace = this.createBox([76, 5, 8], '#22343d', '#d1dbe0', 0.1, 0.08);

    primary.rotation.z = -0.04;
    track.rotation.z = -0.04;
    innerTrack.rotation.z = -0.04;
    accent.rotation.x = 0.22;
    accent.rotation.z = -0.22;
    accent.position.z = 4;
    pivotHousingLeft.position.set(-156, 0, -6);
    pivotHousingRight.position.set(156, 0, -6);
    pivotLeft.rotation.x = Math.PI / 2;
    pivotLeft.position.set(-156, 0, -2);
    pivotRight.rotation.x = Math.PI / 2;
    pivotRight.position.set(156, 0, -2);
    topClamp.position.set(0, -156, -2);
    topClamp.rotation.z = -0.04;
    lowerClamp.position.set(0, 156, -4);
    lowerClamp.rotation.z = -0.04;
    northBrace.position.set(0, -124, 8);
    northBrace.rotation.z = -0.04;
    southBrace.position.set(0, 124, 6);
    southBrace.rotation.z = -0.04;

    group.add(
      primary,
      track,
      innerTrack,
      accent,
      pivotHousingLeft,
      pivotHousingRight,
      pivotLeft,
      pivotRight,
      topClamp,
      lowerClamp,
      northBrace,
      southBrace,
    );
    this.accentArcs.push(group);

    for (let index = 0; index < 48; index += 1) {
      const tick = this.createBox(
        [index % 7 === 0 ? 0.9 : 0.52, index % 7 === 0 ? 7 : 4.4, 0.8],
        '#304753',
        '#c8d5db',
        0.16,
        0.08,
      );
      const angle = (index / 48) * Math.PI * 2 - 0.04;
      const radius = 145;

      tick.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 1.4);
      tick.rotation.z = angle;
      group.add(tick);
    }

    for (let index = 0; index < 4; index += 1) {
      const carrier = this.createBox([20, 34, 12], '#17242b', '#d7e0e5', 0.24, 0.08);
      const angle = -0.04 + (Math.PI / 2) * index;
      const radius = 149;

      carrier.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, -2);
      carrier.rotation.z = angle;
      group.add(carrier);
    }

    const gearSegments = [
      { start: -2.42, end: -0.68, count: 14 },
      { start: 0.84, end: 2.12, count: 11 },
    ];

    gearSegments.forEach((segment) => {
      for (let index = 0; index < segment.count; index += 1) {
        const tooth = this.createBox([5.4, 8.4, 5.4], '#1b2a32', '#d1dce1', 0.22, 0.08);
        const amount = segment.count === 1 ? 0 : index / (segment.count - 1);
        const angle = lerp(segment.start, segment.end, amount);

        tooth.position.set(Math.cos(angle) * 154, Math.sin(angle) * 154, 6);
        tooth.rotation.z = angle;
        group.add(tooth);
      }
    });

    this.createAnchor(group, 'meridian-ring-right', [124, -48, 10]);
    this.createAnchor(group, 'meridian-ring-left', [-124, 48, 10]);
    this.createAnchor(group, 'blueprint-right', [156, 0, 0]);
    this.createAnchor(group, 'blueprint-top', [0, -156, 0]);
  }

  private buildInnerGimbal(group: Group) {
    const equatorRing = this.createTorus(114, 3.6, '#111d24', '#dce5e9', 0.24, 0.08);
    const eclipticRing = this.createTorus(92, 2.8, '#16232b', '#dae2e6', 0.18, 0.08);
    const guideRing = this.createTorus(64, 1.4, '#283b46', '#cad5db', 0.12, 0.08);
    const accent = this.createGlowTorus(122, 1.0, '#9de8ff', 0.36, 0.08, 0.16);
    const yokeLeft = this.createBox([10, 110, 12], '#1e2d36', '#d3dde1', 0.22, 0.08);
    const yokeRight = this.createBox([10, 110, 12], '#1e2d36', '#d3dde1', 0.22, 0.08);
    const yokeTop = this.createBox([92, 8, 10], '#24353e', '#d2dce1', 0.16, 0.08);
    const yokeBottom = this.createBox([78, 6, 8], '#24353e', '#d2dce1', 0.12, 0.08);
    const collar = this.createTorus(36, 3.2, '#18252d', '#d8e1e6', 0.28, 0.08);
    const axialRail = this.createBox([128, 4.6, 5], '#2a3d48', '#cdd8dd', 0.12, 0.08);
    const counterRail = this.createBox([92, 4, 5], '#2a3d48', '#cdd8dd', 0.1, 0.08);
    const spokeA = this.createBox([4.2, 128, 4.2], '#24343d', '#d0dae0', 0.16, 0.08);
    const spokeB = this.createBox([4.2, 108, 4.2], '#24343d', '#d0dae0', 0.14, 0.08);
    const spokeC = this.createBox([4, 84, 4], '#2c404a', '#ccd7dd', 0.08, 0.08);

    equatorRing.rotation.x = 1.06;
    equatorRing.rotation.z = 0.18;
    eclipticRing.rotation.x = 0.68;
    eclipticRing.rotation.z = -0.52;
    guideRing.rotation.x = 1.28;
    guideRing.rotation.z = 0.04;
    accent.rotation.x = 1.06;
    accent.rotation.z = -0.2;
    accent.position.z = 3;
    yokeLeft.position.set(-72, 4, -6);
    yokeLeft.rotation.z = 0.18;
    yokeRight.position.set(72, -4, -6);
    yokeRight.rotation.z = -0.18;
    yokeTop.position.set(0, -48, -2);
    yokeTop.rotation.z = 0.08;
    yokeBottom.position.set(0, 58, -6);
    yokeBottom.rotation.z = -0.06;
    collar.position.z = 6;
    axialRail.position.set(0, 0, 12);
    axialRail.rotation.z = 0.32;
    counterRail.position.set(0, 4, -8);
    counterRail.rotation.z = -0.62;
    spokeA.position.set(0, 0, -6);
    spokeA.rotation.z = 0.78;
    spokeB.position.set(0, 8, -2);
    spokeB.rotation.z = -0.56;
    spokeC.position.set(0, -10, 8);
    spokeC.rotation.z = 0.08;

    group.add(
      equatorRing,
      eclipticRing,
      guideRing,
      accent,
      yokeLeft,
      yokeRight,
      yokeTop,
      yokeBottom,
      collar,
      axialRail,
      counterRail,
      spokeA,
      spokeB,
      spokeC,
    );
    this.accentArcs.push(group);

    this.createAnchor(group, 'equator-ring-right', [92, -16, 10]);
    this.createAnchor(group, 'equator-ring-left', [-92, 12, 10]);
    this.createAnchor(group, 'ecliptic-ring-right', [66, 44, 12]);
    this.createAnchor(group, 'ecliptic-ring-left', [-66, -46, 8]);
  }

  private buildCoreModule(group: Group) {
    const backPlate = this.createDisk(110, 6, '#0f171d', '#e8eef1', 0.14, 0.03);
    const statorDisc = this.createDisk(88, 10, '#1a2830', '#dfe7ea', 0.24, 0.05);
    const rotorDisc = this.createDisk(64, 8, '#22323b', '#dce4e8', 0.34, 0.06);
    const calibrationRing = this.createTorus(74, 3.2, '#18252d', '#dbe4e8', 0.74, 0.08);
    const innerRing = this.createTorus(40, 2.2, '#24343d', '#d6e0e4', 0.52, 0.08);
    const apertureRing = this.createTorus(26, 2.6, '#152229', '#d8e1e6', 0.62, 0.08);
    const hub = this.createDisk(12, 22, '#1f2d35', '#dbe4e8', 0.9, 0.08);
    const lockNut = this.createSolidCylinder(18, 6, '#2a3942', '#dbe4e8', 0.84, 0.08);
    const lowerHousing = this.createBox([122, 10, 12], '#162229', '#dbe3e7', 0.54, 0.08);
    const upperHousing = this.createBox([94, 8, 10], '#24343d', '#d2dce0', 0.44, 0.08);
    const sensorBay = this.createBox([54, 14, 12], '#10181d', '#d6dfe4', 0.82, 0.08);
    const sensorSlot = this.createBox([42, 6, 6], '#0d1418', '#d3dce1', 0.92, 0.08);
    const lensBridge = this.createBox([50, 2.4, 3.2], '#3b505a', '#cfd9de', 0.36, 0.08);
    const verticalBridge = this.createBox([2.4, 44, 3.2], '#3b505a', '#cfd9de', 0.36, 0.08);
    const loaderShell = this.createBox([86, 34, 8], '#363236', '#d8d4cf', 0.28, 0.08);
    const loaderShellCap = this.createBox([42, 8, 8], '#262225', '#d8d4cf', 0.22, 0.08);

    backPlate.position.z = -8;
    statorDisc.position.z = -2;
    rotorDisc.position.z = 6;
    calibrationRing.position.z = 12;
    innerRing.position.z = 18;
    apertureRing.position.z = 22;
    hub.position.z = 16;
    lockNut.rotation.x = Math.PI / 2;
    lockNut.position.z = 24;
    lowerHousing.position.set(0, 0, 18);
    upperHousing.position.set(0, 0, 24);
    sensorBay.position.set(0, 0, 30);
    sensorSlot.position.set(0, 0, 33);
    lensBridge.position.set(0, 0, 35);
    verticalBridge.position.set(0, 0, 35);
    loaderShell.position.set(-44, -60, 30);
    loaderShell.rotation.z = -0.46;
    loaderShellCap.position.set(-2, -54, 31);
    loaderShellCap.rotation.z = -0.18;

    group.add(
      backPlate,
      statorDisc,
      rotorDisc,
      calibrationRing,
      innerRing,
      apertureRing,
      hub,
      lockNut,
      lowerHousing,
      upperHousing,
      sensorBay,
      sensorSlot,
      lensBridge,
      verticalBridge,
      loaderShell,
      loaderShellCap,
    );

    const haloSegments = [
      { radius: 102, arc: 0.2, rotation: 2.48, color: '#9de8ff' },
      { radius: 102, arc: 0.18, rotation: 1.12, color: '#7fd7ff' },
      { radius: 102, arc: 0.16, rotation: -0.06, color: '#d8f4ff' },
      { radius: 102, arc: 0.18, rotation: -1.18, color: '#f2c782' },
    ];

    haloSegments.forEach((segment) => {
      const arc = this.createGlowTorus(
        segment.radius,
        2.6,
        segment.color,
        0.46,
        0.08,
        segment.arc,
      );

      arc.position.z = 38;
      arc.rotation.z = segment.rotation;
      group.add(arc);
    });

    for (let index = 0; index < 8; index += 1) {
      const blade = this.createBox([5, 36, 5], '#22313a', '#d7dfe3', 0.34, 0.08);

      blade.position.z = 18;
      blade.rotation.z = (Math.PI / 4) * index;
      group.add(blade);
    }

    for (let index = 0; index < 6; index += 1) {
      const irisBlade = this.createBox([4.2, 22, 3.2], '#2a3942', '#d7e0e4', 0.42, 0.08);

      irisBlade.position.z = 24;
      irisBlade.rotation.z = (Math.PI / 3) * index + 0.32;
      group.add(irisBlade);
    }

    for (let index = 0; index < 16; index += 1) {
      const tab = this.createBox([2.8, 10, 4], '#2d414b', '#ccd7dd', 0.28, 0.08);
      const angle = (index / 16) * Math.PI * 2 + 0.12;

      tab.position.set(Math.cos(angle) * 74, Math.sin(angle) * 74, 16);
      tab.rotation.z = angle;
      group.add(tab);
    }

    const barMaterial = this.createGlowMaterial('#cceefa', '#bfcbd0', 0.58, 0.12);

    for (let index = 0; index < 15; index += 1) {
      const normalized = index / 14;
      const edgeFalloff = Math.abs(normalized - 0.5) * 2;
      const baseHeight = 3.8 - edgeFalloff * 0.8;
      const bar = new Mesh(new BoxGeometry(1.6, 1, 3.2), barMaterial);

      bar.position.set(lerp(-15, 15, normalized), 0, 36);
      bar.scale.y = baseHeight;
      group.add(bar);
      this.signalBars.push({
        mesh: bar,
        baseHeight,
        index,
      });
    }

    const dotMaterial = this.createGlowMaterial('#b9d9e6', '#bcc9ce', 0.52, 0.12);

    for (let index = 0; index < 6; index += 1) {
      const dot = new Mesh(
        new SphereGeometry(index % 2 === 0 ? 2.1 : 1.6, 10, 10),
        dotMaterial,
      );

      group.add(dot);
      this.orbitDots.push({
        mesh: dot,
        angle: -0.72 + index * 1.02,
        radius: 72,
        speed: 0.14 + (index % 2) * 0.02,
      });
    }

    this.createAnchor(group, 'rete-disc-right', [52, -10, 30]);
    this.createAnchor(group, 'rete-disc-left', [-52, 12, 30]);
    this.createAnchor(group, 'blueprint-center', [0, 0, 28]);
  }

  private buildPointerAssembly(group: Group) {
    const bearing = this.createBox([24, 24, 20], '#101a1f', '#d8e1e5', 0.72, 0.08);
    const armPrimary = this.createBox([110, 4.4, 5], '#1b2931', '#dbe4e8', 0.78, 0.08);
    const armSecondary = this.createBox([86, 3, 4], '#24343d', '#d2dce0', 0.52, 0.08);
    const brace = this.createBox([52, 2.4, 4], '#2b3d48', '#ced8de', 0.4, 0.08);
    const counterBeam = this.createBox([42, 6, 6], '#1d2c34', '#d3dde1', 0.58, 0.08);
    const slider = this.createBox([18, 12, 10], '#22333b', '#d4dde2', 0.72, 0.08);
    const probeHead = this.createBox([14, 5.2, 10], '#e7c891', '#d8c3a0', 0.78, 0.1);
    const forkLeft = this.createBox([2.2, 12, 3.2], '#e7c891', '#d8c3a0', 0.72, 0.1);
    const forkRight = this.createBox([2.2, 12, 3.2], '#e7c891', '#d8c3a0', 0.72, 0.1);
    const sensor = this.createBox([16, 0.8, 1], '#bfe5f2', '#becbd1', 0.64, 0.08);
    const axle = this.createDisk(11, 12, '#1e2c34', '#dce5e9', 0.9, 0.08);
    const counterWeight = this.createSolidCylinder(10, 14, '#22333b', '#d3dde1', 0.8, 0.08);
    const balanceWheel = this.createSolidCylinder(5.5, 18, '#162229', '#d6dfe4', 0.62, 0.08);

    bearing.position.set(0, 0, 18);
    armPrimary.position.set(6, 8, 20);
    armPrimary.rotation.z = 0.32;
    armSecondary.position.set(-4, 3, 26);
    armSecondary.rotation.z = 0.32;
    brace.position.set(-8, -4, 23);
    brace.rotation.z = -0.16;
    counterBeam.position.set(-44, 18, 18);
    counterBeam.rotation.z = 0.28;
    slider.position.set(24, -8, 22);
    slider.rotation.z = 0.32;
    probeHead.position.set(50, -16, 22);
    probeHead.rotation.z = -0.14;
    forkLeft.position.set(56, -20, 19);
    forkLeft.rotation.z = -0.14;
    forkRight.position.set(56, -20, 25);
    forkRight.rotation.z = -0.14;
    sensor.position.set(40, -10, 28);
    sensor.rotation.z = 0.32;
    axle.position.z = 18;
    counterWeight.rotation.x = Math.PI / 2;
    counterWeight.position.set(-52, 22, 16);
    balanceWheel.rotation.x = Math.PI / 2;
    balanceWheel.position.set(-30, 14, 12);

    group.add(
      bearing,
      armPrimary,
      armSecondary,
      brace,
      counterBeam,
      slider,
      probeHead,
      forkLeft,
      forkRight,
      sensor,
      axle,
      counterWeight,
      balanceWheel,
    );
    this.createAnchor(group, 'pointer-rule-right', [60, -10, 24]);
    this.createAnchor(group, 'pointer-rule-left', [-52, 18, 18]);
  }

  private createAnchor(group: Group, id: string, position: VectorTuple) {
    const anchor = new Object3D();

    anchor.position.copy(vectorFromTuple(position));
    group.add(anchor);
    this.anchors.set(id, anchor);
  }

  private updateBackground(lightBlend: number) {
    this.background.copy(DARK_BG).lerp(LIGHT_BG, lightBlend);
    this.renderer.setClearColor(this.background);
  }

  private updateCamera(
    progress: number,
    handoff: number,
    exploded: number,
    atlas: number,
    motion: number,
  ) {
    const compactFov = this.compact ? 1.6 : 0;
    const compactLookOffset = this.compact ? -10 : 0;
    const bob =
      this.servoOscillation(performance.now() * 0.001, 0.34) *
      0.2 *
      motion *
      (1 - exploded);
    const pose =
      progress < ASSEMBLED_END
        ? this.interpolateCamera(INTRO_CAMERA, ASSEMBLED_CAMERA, handoff)
        : progress < EXPLODED_END
          ? this.interpolateCamera(ASSEMBLED_CAMERA, EXPLODED_CAMERA, exploded)
          : this.interpolateCamera(EXPLODED_CAMERA, ATLAS_CAMERA, atlas);

    this.camera.fov = pose.fov + compactFov;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(
      pose.position[0],
      pose.position[1] + bob,
      pose.position[2],
    );
    this.camera.lookAt(
      pose.lookAt[0] + compactLookOffset,
      pose.lookAt[1],
      pose.lookAt[2],
    );
  }

  private updateDevicePose(
    progress: number,
    handoff: number,
    exploded: number,
    atlas: number,
    intro: number,
    motion: number,
  ) {
    const floatY =
      this.servoOscillation(performance.now() * 0.001 + 0.4, 0.42) *
      0.22 *
      motion *
      (1 - smoothStep(HANDOFF_END, EXPLODED_END, progress));
    const pose =
      progress < ASSEMBLED_END
        ? this.interpolateDevice(INTRO_DEVICE, ASSEMBLED_DEVICE, handoff)
        : progress < EXPLODED_END
          ? this.interpolateDevice(ASSEMBLED_DEVICE, EXPLODED_DEVICE, exploded)
          : this.interpolateDevice(EXPLODED_DEVICE, ATLAS_DEVICE, atlas);

    this.deviceRoot.position.set(
      pose.position[0],
      pose.position[1] + floatY,
      pose.position[2],
    );
    this.deviceRoot.rotation.set(pose.rotation[0], pose.rotation[1], pose.rotation[2]);
    this.deviceRoot.scale.setScalar(
      pose.scale * lerp(0.96, 1, intro) * (this.compact ? 0.82 : 1),
    );
  }

  private updateAssemblies(
    time: number,
    handoff: number,
    exploded: number,
    atlas: number,
    motion: number,
  ) {
    const basePose = this.resolveAssemblyPose(BASE_EXPLODED, BASE_ATLAS, exploded, atlas);
    const outerPose = this.resolveAssemblyPose(OUTER_EXPLODED, OUTER_ATLAS, exploded, atlas);
    const innerPose = this.resolveAssemblyPose(INNER_EXPLODED, INNER_ATLAS, exploded, atlas);
    const corePose = this.resolveAssemblyPose(CORE_EXPLODED, CORE_ATLAS, exploded, atlas);
    const pointerPose = this.resolveAssemblyPose(POINTER_EXPLODED, POINTER_ATLAS, exploded, atlas);

    this.applyAssemblyPose(this.baseFrame, basePose);
    this.applyAssemblyPose(this.outerGimbal, outerPose);
    this.applyAssemblyPose(this.innerGimbal, innerPose);
    this.applyAssemblyPose(this.coreModule, corePose);
    this.applyAssemblyPose(this.pointerAssembly, pointerPose);

    const structuralBlend = Math.pow(exploded, 0.82);
    const basePresence = lerp(0.015, 1, structuralBlend);
    const outerPresence = lerp(0.03, 1, structuralBlend);
    const innerPresence = lerp(0.12, 1, Math.max(structuralBlend, atlas * 0.32));
    const pointerPresence = lerp(0.88, 1, Math.pow(handoff, 1.12));

    this.baseFrame.scale.setScalar(basePresence);
    this.outerGimbal.scale.setScalar(outerPresence);
    this.innerGimbal.scale.setScalar(innerPresence);
    this.coreModule.scale.setScalar(lerp(0.94, 1, handoff));
    this.pointerAssembly.scale.setScalar(pointerPresence);

    this.baseFrame.position.z -= (1 - structuralBlend) * 160;
    this.outerGimbal.position.z -= (1 - structuralBlend) * 112;
    this.innerGimbal.position.z -= (1 - structuralBlend) * 48;
    this.pointerAssembly.position.z += (1 - handoff) * 20;
    this.coreModule.position.z += (1 - handoff) * 18;

    const outerServo = this.servoOscillation(time + 0.6, 0.52) * 0.024 * motion;
    const innerServo = this.servoOscillation(time + 0.1, 0.78) * 0.032 * motion;
    const pointerServo = this.servoOscillation(time + 1.1, 1.02) * 0.05 * motion;
    const calibrationSweep = Math.sin(time * 0.34) * 0.016 * motion;

    this.outerGimbal.rotation.z += outerServo * (0.22 + exploded * 0.78);
    this.outerGimbal.rotation.x += calibrationSweep * (0.18 + exploded * 0.64);
    this.innerGimbal.rotation.y += innerServo * (0.18 + handoff * 0.82);
    this.innerGimbal.rotation.z +=
      Math.sin(time * 0.42 + 0.4) * 0.018 * motion * (0.14 + atlas * 0.86);
    this.coreModule.rotation.z +=
      Math.sin(time * 0.28 + 0.3) * 0.026 * motion * (0.18 + atlas * 0.54);
    this.pointerAssembly.rotation.y += pointerServo * (0.18 + exploded * 0.82);
    this.pointerAssembly.rotation.z +=
      Math.sin(time * 0.86 + 0.6) * 0.036 * motion * (0.16 + atlas * 0.64);
    this.baseFrame.rotation.y += Math.sin(time * 0.18) * 0.006 * motion;
  }

  private updateSignal(
    time: number,
    intro: number,
    overlay: number,
    motion: number,
    lightBlend: number,
    modularBlend: number,
  ) {
    const introPresence = (1 - lightBlend * 0.72) * intro;
    const activeMotion = introPresence * motion;
    const lastSignalIndex = Math.max(1, this.signalBars.length - 1);
    const sweep = (Math.sin(time * 1.08) * 0.5 + 0.5) * lastSignalIndex;

    this.signalBars.forEach((bar) => {
      const distance = Math.abs(bar.index - sweep);
      const focus = clamp(1 - distance / 2.8);
      const pulse =
        0.86 +
        focus * 0.28 +
        Math.sin(time * 3.4 + bar.index * 0.32) * 0.03 * activeMotion;
      const falloff = 1 - modularBlend * 0.24;

      bar.mesh.scale.y = bar.baseHeight * pulse * falloff;
      bar.mesh.position.y =
        (focus * 0.72 + Math.sin(time * 0.8 + bar.index * 0.22) * 0.12) * activeMotion;
    });

    this.orbitDots.forEach((dot, index) => {
      const angle =
        dot.angle +
        Math.sin(time * dot.speed + index * 0.4) * 0.04 * activeMotion;
      const radius =
        dot.radius +
        Math.sin(time * dot.speed * 0.74 + index) * 0.8 * activeMotion;

      dot.mesh.position.set(
        Math.cos(angle) * radius,
        Math.sin(angle) * radius * 0.72,
        28 + Math.sin(time * 0.96 + index * 0.7) * 0.4 * activeMotion,
      );
      dot.mesh.scale.setScalar(0.72 - lightBlend * 0.24 + (index % 3 === 0 ? 0.08 : 0));
    });

    this.accentArcs.forEach((group, index) => {
      group.rotation.z +=
        this.servoOscillation(time + index * 0.2, 0.12 + index * 0.02) *
        0.00045 *
        motion;
    });

    this.deviceRoot.rotation.z += Math.sin(time * 0.34) * 0.004 * overlay * motion;
  }

  private updateMaterialTones(lightBlend: number, atlas: number) {
    const lineBlend = Math.min(1, lightBlend * 1.12 + atlas * 0.14);

    this.toneMaterials.forEach((tone) => {
      tone.material.color.copy(tone.dark).lerp(tone.light, lightBlend);
      tone.material.opacity = lerp(tone.darkOpacity, tone.lightOpacity, lineBlend);
    });

    this.lineTones.forEach((tone) => {
      tone.material.color.copy(tone.dark).lerp(tone.light, lineBlend);
      tone.material.opacity = lerp(tone.darkOpacity, tone.lightOpacity, lineBlend);
    });

    this.ambientLight.intensity = lerp(1.08, 1.68, lightBlend);
    this.keyLight.intensity = lerp(1.34, 0.94, lightBlend);
    this.rimLight.intensity = lerp(0.76, 0.3, lightBlend);
  }

  private resolveCanvasOpacity(
    progress: number,
    handoff: number,
    exploded: number,
    atlas: number,
    earlyPhase: boolean,
  ) {
    const opacity =
      progress < ASSEMBLED_END
        ? lerp(INTRO_CAMERA.canvasOpacity, ASSEMBLED_CAMERA.canvasOpacity, handoff)
        : progress < EXPLODED_END
          ? lerp(ASSEMBLED_CAMERA.canvasOpacity, EXPLODED_CAMERA.canvasOpacity, exploded)
          : lerp(EXPLODED_CAMERA.canvasOpacity, ATLAS_CAMERA.canvasOpacity, atlas);

    const attenuation = earlyPhase ? lerp(0.22, 0.58, handoff) : 1;

    return clamp(opacity * attenuation, 0.04, 1).toFixed(3);
  }

  private resolveAssemblyPose(
    explodedPose: AssemblyPose,
    atlasPose: AssemblyPose,
    exploded: number,
    atlas: number,
  ) {
    if (exploded <= 0) {
      return REST_ASSEMBLY;
    }

    if (atlas <= 0) {
      return this.interpolateAssembly(REST_ASSEMBLY, explodedPose, exploded);
    }

    return this.interpolateAssembly(explodedPose, atlasPose, atlas);
  }

  private applyAssemblyPose(group: Group, pose: AssemblyPose) {
    group.position.copy(vectorFromTuple(pose.position));
    group.rotation.set(pose.rotation[0], pose.rotation[1], pose.rotation[2]);
  }

  private interpolateCamera(from: CameraPose, to: CameraPose, amount: number): CameraPose {
    return {
      position: this.interpolateTuple(from.position, to.position, amount),
      lookAt: this.interpolateTuple(from.lookAt, to.lookAt, amount),
      fov: lerp(from.fov, to.fov, amount),
      canvasOpacity: lerp(from.canvasOpacity, to.canvasOpacity, amount),
    };
  }

  private interpolateDevice(from: DevicePose, to: DevicePose, amount: number): DevicePose {
    return {
      position: this.interpolateTuple(from.position, to.position, amount),
      rotation: this.interpolateTuple(from.rotation, to.rotation, amount),
      scale: lerp(from.scale, to.scale, amount),
    };
  }

  private interpolateAssembly(
    from: AssemblyPose,
    to: AssemblyPose,
    amount: number,
  ): AssemblyPose {
    return {
      position: this.interpolateTuple(from.position, to.position, amount),
      rotation: this.interpolateTuple(from.rotation, to.rotation, amount),
    };
  }

  private interpolateTuple(from: VectorTuple, to: VectorTuple, amount: number): VectorTuple {
    return [
      lerp(from[0], to[0], amount),
      lerp(from[1], to[1], amount),
      lerp(from[2], to[2], amount),
    ];
  }

  private servoOscillation(time: number, speed: number) {
    return Math.sin(time * speed) * 0.68 + Math.sin(time * speed * 2.14 + 0.6) * 0.32;
  }

  private createSolidMaterial(
    dark: string,
    light: string,
    darkOpacity: number,
    lightOpacity: number,
  ) {
    const material = new MeshStandardMaterial({
      color: dark,
      roughness: 0.42,
      metalness: 0.28,
      transparent: true,
      opacity: darkOpacity,
    });

    this.toneMaterials.push({
      material,
      dark: new Color(dark),
      light: new Color(light),
      darkOpacity,
      lightOpacity,
    });

    return material;
  }

  private createGlowMaterial(
    dark: string,
    light: string,
    darkOpacity: number,
    lightOpacity: number,
  ) {
    const material = new MeshBasicMaterial({
      color: dark,
      transparent: true,
      opacity: darkOpacity,
      toneMapped: false,
    });

    this.toneMaterials.push({
      material,
      dark: new Color(dark),
      light: new Color(light),
      darkOpacity,
      lightOpacity,
    });

    return material;
  }

  private createLineMaterial(
    dark: string,
    light: string,
    darkOpacity: number,
    lightOpacity: number,
  ) {
    const material = new LineBasicMaterial({
      color: dark,
      transparent: true,
      opacity: darkOpacity,
    });

    this.lineTones.push({
      material,
      dark: new Color(dark),
      light: new Color(light),
      darkOpacity,
      lightOpacity,
    });

    return material;
  }

  private createBox(
    size: readonly [number, number, number],
    dark: string,
    light: string,
    darkOpacity: number,
    lightOpacity: number,
  ) {
    const mesh = new Mesh(
      new BoxGeometry(size[0], size[1], size[2]),
      this.createSolidMaterial(dark, light, darkOpacity, lightOpacity),
    );

    this.attachEdges(mesh);
    return mesh;
  }

  private createDisk(
    radius: number,
    depth: number,
    dark: string,
    light: string,
    darkOpacity: number,
    lightOpacity: number,
  ) {
    const mesh = new Mesh(
      new CylinderGeometry(radius, radius, depth, 64),
      this.createSolidMaterial(dark, light, darkOpacity, lightOpacity),
    );

    mesh.rotation.x = Math.PI / 2;
    this.attachEdges(mesh, '#0d1419', '#90a5ad', 0.08, 0.36);
    return mesh;
  }

  private createSolidCylinder(
    radius: number,
    depth: number,
    dark: string,
    light: string,
    darkOpacity: number,
    lightOpacity: number,
  ) {
    const mesh = new Mesh(
      new CylinderGeometry(radius, radius, depth, 36),
      this.createSolidMaterial(dark, light, darkOpacity, lightOpacity),
    );

    this.attachEdges(mesh, '#0d1419', '#90a5ad', 0.08, 0.36);
    return mesh;
  }

  private createTorus(
    radius: number,
    tube: number,
    dark: string,
    light: string,
    darkOpacity: number,
    lightOpacity: number,
  ) {
    const mesh = new Mesh(
      new TorusGeometry(radius, tube, 12, 128),
      this.createSolidMaterial(dark, light, darkOpacity, lightOpacity),
    );

    this.attachEdges(mesh, '#0d1419', '#95a9b1', 0.08, 0.34);
    return mesh;
  }

  private createGlowTorus(
    radius: number,
    tube: number,
    color: string,
    darkOpacity: number,
    lightOpacity: number,
    arc: number,
  ) {
    return new Mesh(
      new TorusGeometry(radius, tube, 10, 96, arc * Math.PI * 2),
      this.createGlowMaterial(color, '#b6c4ca', darkOpacity, lightOpacity),
    );
  }

  private attachEdges(
    mesh: Mesh,
    dark = '#0b1217',
    light = '#92a6ae',
    darkOpacity = 0.08,
    lightOpacity = 0.32,
  ) {
    const edges = new LineSegments(
      new EdgesGeometry(mesh.geometry),
      this.createLineMaterial(dark, light, darkOpacity, lightOpacity),
    );

    mesh.add(edges);
  }
}
