import { createTimeline, stagger } from 'animejs';
import { clamp, easeOut, lerp } from './math.ts';
import { ASSEMBLED_END, HANDOFF_END, INTRO_END, rangeProgress } from './reveal.ts';
import type {
  PresentationState,
  RenderMode,
  SceneLayer,
  SceneRevealPhase,
} from './types.ts';

const SVG_NS = 'http://www.w3.org/2000/svg';
const LOADER_SCALE_DESKTOP = 1.34;
const LOADER_SCALE_COMPACT = 1.14;
const LOADER_FRAME_RADIUS = 156;
const LOADER_FRAME_RATIO = 4;

type ProjectedPoint = {
  x: number;
  y: number;
};

type LoaderFrame = {
  center: ProjectedPoint;
  right: ProjectedPoint;
  top: ProjectedPoint;
};

type LoaderBar = {
  element: SVGRectElement;
  baseHeight: number;
  index: number;
};

type OrbitDot = {
  element: SVGCircleElement;
  angle: number;
  radius: number;
  speed: number;
  eccentricity: number;
};

const HALO_SEGMENTS = [
  { radius: 102, arc: 0.2, rotation: 2.48, tone: 'cool' },
  { radius: 102, arc: 0.18, rotation: 1.12, tone: 'cool' },
  { radius: 102, arc: 0.16, rotation: -0.06, tone: 'ice' },
  { radius: 102, arc: 0.18, rotation: -1.18, tone: 'warm' },
] as const;

const svgEl = <T extends keyof SVGElementTagNameMap>(tag: T) =>
  document.createElementNS(SVG_NS, tag);

const describeArc = (radius: number, start: number, end: number) => {
  const largeArc = end - start > Math.PI ? 1 : 0;
  const x1 = Math.cos(start) * radius;
  const y1 = Math.sin(start) * radius;
  const x2 = Math.cos(end) * radius;
  const y2 = Math.sin(end) * radius;

  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
};

export class IntroLoaderLayer implements SceneLayer {
  readonly root = svgEl('svg');

  private readonly coreGroup = svgEl('g');

  private readonly haloGroup = svgEl('g');

  private readonly shellGroup = svgEl('g');

  private readonly traceElements: SVGGeometryElement[] = [];

  private readonly fillElements: SVGGraphicsElement[] = [];

  private readonly accentElements: SVGGraphicsElement[] = [];

  private readonly signalBars: LoaderBar[] = [];

  private readonly orbitDots: OrbitDot[] = [];

  private width = 1;

  private height = 1;

  private reducedMotion = false;

  private introStarted = false;

  constructor() {
    this.root.classList.add('engine-loader');
    this.coreGroup.classList.add('engine-loader__core');
    this.buildLoader();
    this.root.append(this.coreGroup);
  }

  setReducedMotion(reducedMotion: boolean) {
    this.reducedMotion = reducedMotion;

    if (reducedMotion) {
      this.finishIntro();
    } else if (this.root.isConnected) {
      this.startIntro();
    }
  }

  mount(root: HTMLElement) {
    root.append(this.root);
    this.syncTraceLengths();

    if (this.reducedMotion) {
      this.finishIntro();
      return;
    }

    this.startIntro();
  }

  resize(viewport: { width: number; height: number }) {
    this.width = Math.max(1, Math.floor(viewport.width));
    this.height = Math.max(1, Math.floor(viewport.height));
    this.root.setAttribute('viewBox', `0 0 ${this.width} ${this.height}`);
  }

  update(
    progress: number,
    presentation: PresentationState,
    mode: RenderMode,
    reveal: SceneRevealPhase,
    frame: LoaderFrame | null,
  ) {
    void reveal;
    const now = performance.now() * 0.001;
    const intro = easeOut(presentation.intro);
    const handoff = easeOut(rangeProgress(INTRO_END, HANDOFF_END, progress));
    const fadeOut = easeOut(rangeProgress(INTRO_END, ASSEMBLED_END, progress));
    const activeMotion = mode.reducedMotion ? 0 : (1 - handoff) * (1 - fadeOut * 0.68);
    const visibility = intro * (1 - fadeOut) * lerp(1, 0.72, handoff);
    const settle = easeOut(rangeProgress(0, INTRO_END, progress));
    const driftX = lerp(frame ? (mode.compact ? -4 : -6) : mode.compact ? -8 : -12, 0, settle);
    const driftY = lerp(frame ? 4 : 8, 0, settle);
    const pulse = 1 + Math.sin(now * 1.2) * 0.004 * activeMotion;
    const rotation =
      lerp(frame ? -1.4 : -3.2, 0, settle) +
      Math.sin(now * 0.42) * 0.6 * activeMotion;
    const targetX = frame ? frame.center.x : mode.compact ? this.width * 0.62 : this.width * 0.72;
    const targetY = frame ? frame.center.y : mode.compact ? this.height * 0.4 : this.height * 0.5;
    const frameRadius = frame
      ? (Math.hypot(frame.right.x - frame.center.x, frame.right.y - frame.center.y) +
          Math.hypot(frame.top.x - frame.center.x, frame.top.y - frame.center.y)) *
          0.5
      : null;
    const baseScale = frameRadius
      ? (frameRadius / LOADER_FRAME_RADIUS) * LOADER_FRAME_RATIO
      : mode.compact
        ? LOADER_SCALE_COMPACT
        : LOADER_SCALE_DESKTOP;
    const scale = lerp(baseScale, baseScale * 0.94, handoff);

    this.root.style.opacity = clamp(visibility, 0, 1).toFixed(3);
    this.coreGroup.setAttribute(
      'transform',
      `translate(${(targetX + driftX).toFixed(2)} ${(targetY + driftY).toFixed(2)}) rotate(${rotation.toFixed(2)}) scale(${(scale * pulse).toFixed(4)})`,
    );

    this.haloGroup.setAttribute(
      'transform',
      `rotate(${(Math.sin(now * 0.28) * 3.2 * activeMotion).toFixed(2)})`,
    );
    this.shellGroup.setAttribute(
      'transform',
      `translate(${(Math.sin(now * 0.24 + 0.2) * 1.6 * activeMotion).toFixed(2)} ${(Math.cos(now * 0.32) * 1.2 * activeMotion).toFixed(2)}) rotate(${(Math.sin(now * 0.22) * 1.8 * activeMotion).toFixed(2)})`,
    );

    this.updateSignal(now, activeMotion, fadeOut);
  }

  dispose() {
    this.root.remove();
  }

  private buildLoader() {
    const fills = svgEl('g');
    const traces = svgEl('g');
    const bars = svgEl('g');
    const dots = svgEl('g');
    const reticle = svgEl('g');

    fills.append(
      this.createCircleFill(0, 0, 110, 'engine-loader__disc'),
      this.createCircleFill(0, 0, 88, 'engine-loader__disc engine-loader__disc--mid'),
      this.createCircleFill(0, 0, 64, 'engine-loader__disc engine-loader__disc--inner'),
      this.createRectFill(-61, -6, 122, 12, 6, 'engine-loader__housing'),
      this.createRectFill(-47, -12, 94, 8, 4, 'engine-loader__housing engine-loader__housing--upper'),
      this.createRectFill(-27, -8, 54, 16, 4, 'engine-loader__sensor-bay'),
      this.createRectFill(-21, -3, 42, 6, 3, 'engine-loader__sensor-slot'),
      this.createCircleFill(0, 0, 12, 'engine-loader__hub'),
      this.createCircleFill(0, 0, 18, 'engine-loader__lock-ring'),
    );

    traces.append(
      this.createTraceCircle(0, 0, 156, 'engine-loader__frame'),
      this.createTraceCircle(0, 0, 145, 'engine-loader__frame engine-loader__frame--inner'),
      this.createTraceCircle(0, 0, 110, 'engine-loader__ring'),
      this.createTraceCircle(0, 0, 88, 'engine-loader__ring engine-loader__ring--mid'),
      this.createTraceCircle(0, 0, 74, 'engine-loader__ring engine-loader__ring--fine'),
      this.createTraceCircle(0, 0, 40, 'engine-loader__ring engine-loader__ring--fine'),
      this.createTraceCircle(0, 0, 26, 'engine-loader__ring engine-loader__ring--inner'),
      this.createTraceEllipse(0, 0, 72, 52, 'engine-loader__orbit'),
      this.createTraceCircle(0, 0, 18, 'engine-loader__reticle'),
      this.createTraceLine(-22, 0, 22, 0, 'engine-loader__cross'),
      this.createTraceLine(0, -22, 0, 22, 'engine-loader__cross'),
    );

    for (let index = 0; index < 16; index += 1) {
      const angle = (index / 16) * Math.PI * 2 + 0.12;
      const innerRadius = 69;
      const outerRadius = 79;

      traces.append(
        this.createTraceLine(
          Math.cos(angle) * innerRadius,
          Math.sin(angle) * innerRadius,
          Math.cos(angle) * outerRadius,
          Math.sin(angle) * outerRadius,
          'engine-loader__calibration',
        ),
      );
    }

    for (let index = 0; index < 24; index += 1) {
      const angle = (index / 24) * Math.PI * 2 - 0.04;
      const innerRadius = index % 3 === 0 ? 145 : 148;
      const outerRadius = index % 3 === 0 ? 156 : 153;

      traces.append(
        this.createTraceLine(
          Math.cos(angle) * innerRadius,
          Math.sin(angle) * innerRadius,
          Math.cos(angle) * outerRadius,
          Math.sin(angle) * outerRadius,
          'engine-loader__frame-tick',
        ),
      );
    }

    HALO_SEGMENTS.forEach((segment) => {
      const path = svgEl('path');
      const halfArc = segment.arc * Math.PI;

      path.setAttribute(
        'd',
        describeArc(segment.radius, segment.rotation - halfArc, segment.rotation + halfArc),
      );
      path.setAttribute('class', `engine-loader__arc engine-loader__arc--${segment.tone}`);
      path.style.opacity = '0';
      this.haloGroup.append(path);
      this.accentElements.push(path);
    });

    const shellPath =
      'M -94 -10 L -89 -44 L -69 -72 L -42 -82 L -30 -70 L -60 -52 L -74 -28 L -70 30 L -88 42 L -96 6 Z';
    const shellFill = svgEl('path');
    const shellTrace = svgEl('path');
    const shellCap = svgEl('rect');
    const shellCapTrace = svgEl('rect');

    shellFill.setAttribute('class', 'engine-loader__shell');
    shellFill.setAttribute('d', shellPath);
    shellTrace.setAttribute('class', 'engine-loader__shell-trace');
    shellTrace.setAttribute('d', shellPath);
    shellCap.setAttribute('class', 'engine-loader__shell-cap');
    shellCap.setAttribute('x', '-20');
    shellCap.setAttribute('y', '-57');
    shellCap.setAttribute('width', '38');
    shellCap.setAttribute('height', '8');
    shellCap.setAttribute('rx', '4');
    shellCap.setAttribute('transform', 'rotate(-10)');
    shellCapTrace.setAttribute('class', 'engine-loader__shell-trace');
    shellCapTrace.setAttribute('x', '-20');
    shellCapTrace.setAttribute('y', '-57');
    shellCapTrace.setAttribute('width', '38');
    shellCapTrace.setAttribute('height', '8');
    shellCapTrace.setAttribute('rx', '4');
    shellCapTrace.setAttribute('transform', 'rotate(-10)');

    shellFill.style.opacity = '0';
    shellCap.style.opacity = '0';
    this.fillElements.push(shellFill, shellCap);
    this.traceElements.push(shellTrace, shellCapTrace);
    this.shellGroup.append(shellFill, shellCap, shellTrace, shellCapTrace);

    for (let index = 0; index < 15; index += 1) {
      const normalized = index / 14;
      const edgeFalloff = Math.abs(normalized - 0.5) * 2;
      const baseHeight = 20 + (1 - edgeFalloff) * 34;
      const bar = svgEl('rect');

      bar.setAttribute('class', 'engine-loader__bar');
      bar.setAttribute('width', '3.2');
      bar.setAttribute('rx', '1.6');
      bar.style.opacity = '0';
      bars.append(bar);
      this.signalBars.push({
        element: bar,
        baseHeight,
        index,
      });
    }

    for (let index = 0; index < 6; index += 1) {
      const dot = svgEl('circle');

      dot.setAttribute('class', 'engine-loader__dot');
      dot.setAttribute('r', `${index % 2 === 0 ? 2.2 : 1.7}`);
      dot.style.opacity = '0';
      dots.append(dot);
      this.orbitDots.push({
        element: dot,
        angle: -0.76 + index * 1.02,
        radius: 72,
        speed: 0.36 + (index % 2) * 0.06,
        eccentricity: 0.72,
      });
    }

    reticle.append(
      this.createTraceLine(-12, 0, 12, 0, 'engine-loader__axis'),
      this.createTraceLine(0, -12, 0, 12, 'engine-loader__axis'),
    );

    this.coreGroup.append(fills, this.haloGroup, this.shellGroup, traces, bars, dots, reticle);
  }

  private updateSignal(now: number, activeMotion: number, fadeOut: number) {
    const lastIndex = Math.max(1, this.signalBars.length - 1);
    const sweep = (Math.sin(now * 1.06) * 0.5 + 0.5) * lastIndex;
    const damping = 1 - fadeOut * 0.34;

    this.signalBars.forEach((bar) => {
      const normalized = bar.index / lastIndex;
      const edgeFalloff = Math.abs(normalized - 0.5) * 2;
      const distance = Math.abs(bar.index - sweep);
      const focus = clamp(1 - distance / 3.2);
      const pulse =
        0.84 +
        focus * 0.24 +
        Math.sin(now * 3.4 + bar.index * 0.32) * 0.04 * activeMotion;
      const height = bar.baseHeight * pulse * damping;
      const x = lerp(-28, 28, normalized) - 1.6;
      const y = -height * 0.5;

      bar.element.setAttribute('x', `${x.toFixed(2)}`);
      bar.element.setAttribute('y', `${y.toFixed(2)}`);
      bar.element.setAttribute('height', `${height.toFixed(2)}`);
      bar.element.style.opacity = `${0.42 + (1 - edgeFalloff) * 0.3 + focus * 0.16}`;
    });

    this.orbitDots.forEach((dot, index) => {
      const angle = dot.angle + now * dot.speed * activeMotion * 0.8;
      const radius = dot.radius + Math.sin(now * 0.82 + index) * 1.2 * activeMotion;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius * dot.eccentricity;
      const opacity = 0.42 + Math.sin(now * 1.6 + index * 0.8) * 0.08 * activeMotion;

      dot.element.setAttribute('cx', `${x.toFixed(2)}`);
      dot.element.setAttribute('cy', `${y.toFixed(2)}`);
      dot.element.style.opacity = clamp(opacity + 0.34, 0.36, 0.9).toFixed(3);
    });
  }

  private createCircleFill(cx: number, cy: number, radius: number, className: string) {
    const circle = svgEl('circle');

    circle.setAttribute('class', className);
    circle.setAttribute('cx', `${cx}`);
    circle.setAttribute('cy', `${cy}`);
    circle.setAttribute('r', `${radius}`);
    circle.style.opacity = '0';
    this.fillElements.push(circle);
    return circle;
  }

  private createRectFill(
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
    className: string,
  ) {
    const rect = svgEl('rect');

    rect.setAttribute('class', className);
    rect.setAttribute('x', `${x}`);
    rect.setAttribute('y', `${y}`);
    rect.setAttribute('width', `${width}`);
    rect.setAttribute('height', `${height}`);
    rect.setAttribute('rx', `${radius}`);
    rect.style.opacity = '0';
    this.fillElements.push(rect);
    return rect;
  }

  private createTraceCircle(cx: number, cy: number, radius: number, className: string) {
    const circle = svgEl('circle');

    circle.setAttribute('class', className);
    circle.setAttribute('cx', `${cx}`);
    circle.setAttribute('cy', `${cy}`);
    circle.setAttribute('r', `${radius}`);
    this.traceElements.push(circle);
    return circle;
  }

  private createTraceEllipse(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    className: string,
  ) {
    const ellipse = svgEl('ellipse');

    ellipse.setAttribute('class', className);
    ellipse.setAttribute('cx', `${cx}`);
    ellipse.setAttribute('cy', `${cy}`);
    ellipse.setAttribute('rx', `${rx}`);
    ellipse.setAttribute('ry', `${ry}`);
    this.traceElements.push(ellipse);
    return ellipse;
  }

  private createTraceLine(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    className: string,
  ) {
    const line = svgEl('line');

    line.setAttribute('class', className);
    line.setAttribute('x1', `${x1}`);
    line.setAttribute('y1', `${y1}`);
    line.setAttribute('x2', `${x2}`);
    line.setAttribute('y2', `${y2}`);
    this.traceElements.push(line);
    return line;
  }

  private syncTraceLengths() {
    this.traceElements.forEach((element) => {
      const length = element.getTotalLength();

      element.style.strokeDasharray = `${length}`;
      element.style.strokeDashoffset = `${length}`;
      element.style.opacity = '0';
    });
  }

  private startIntro() {
    if (this.introStarted || this.reducedMotion) {
      return;
    }

    this.introStarted = true;

    createTimeline({
      defaults: {
        ease: 'outExpo',
      },
    })
      .add(
        this.traceElements,
        {
          strokeDashoffset: 0,
          opacity: [0, 1],
          duration: 760,
        },
        stagger(16),
      )
      .add(
        this.fillElements,
        {
          opacity: [0, 1],
          duration: 520,
        },
        120,
      )
      .add(
        this.accentElements,
        {
          opacity: [0, 1],
          duration: 460,
        },
        stagger(60, { start: 160 }),
      )
      .add(
        this.signalBars.map((item) => item.element),
        {
          opacity: [0, 1],
          duration: 320,
        },
        stagger(18, { start: 280 }),
      )
      .add(
        this.orbitDots.map((item) => item.element),
        {
          opacity: [0, 0.9],
          duration: 260,
        },
        stagger(24, { start: 320 }),
      )
      .init();
  }

  private finishIntro() {
    this.traceElements.forEach((element) => {
      element.style.strokeDashoffset = '0';
      element.style.opacity = '1';
    });

    this.fillElements.forEach((element) => {
      element.style.opacity = '1';
    });

    this.accentElements.forEach((element) => {
      element.style.opacity = '1';
    });

    this.signalBars.forEach((bar) => {
      bar.element.style.opacity = '1';
    });

    this.orbitDots.forEach((dot) => {
      dot.element.style.opacity = '0.9';
    });
  }
}
