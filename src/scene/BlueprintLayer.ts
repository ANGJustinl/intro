import { createTimeline, stagger } from 'animejs';
import type { Object3D } from 'three';
import { easeOut, lerp } from './math.ts';
import { ASSEMBLED_END, HANDOFF_END, INTRO_END, rangeProgress } from './reveal.ts';
import type {
  PresentationState,
  RenderMode,
  SceneLayer,
  SceneRevealPhase,
} from './types.ts';

const SVG_NS = 'http://www.w3.org/2000/svg';
const BLUEPRINT_RADIUS = 156;
const BLUEPRINT_PERSPECTIVE_MIX = 0.32;

type ProjectedPoint = {
  x: number;
  y: number;
};

type AnchorEntry = {
  id: string;
  anchor: Object3D;
};

const svgEl = <T extends keyof SVGElementTagNameMap>(tag: T) =>
  document.createElementNS(SVG_NS, tag);

export class BlueprintLayer implements SceneLayer {
  readonly root = svgEl('svg');

  private readonly deviceGroup = svgEl('g');

  private readonly traceElements: SVGGeometryElement[] = [];

  private readonly signalBars: SVGRectElement[] = [];

  private readonly orbitDots: SVGCircleElement[] = [];

  private width = 1;

  private height = 1;

  private reducedMotion = false;

  private introStarted = false;

  constructor() {
    this.root.classList.add('engine-blueprint');
    this.deviceGroup.classList.add('engine-blueprint__device');
    this.buildBlueprint();
    this.root.append(this.deviceGroup);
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
    } else {
      this.startIntro();
    }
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
    anchors: AnchorEntry[],
    project: (object: Object3D) => ProjectedPoint,
  ) {
    void presentation;
    const handoff = easeOut(rangeProgress(INTRO_END, HANDOFF_END, progress));
    const assembledFade = easeOut(rangeProgress(HANDOFF_END, ASSEMBLED_END, progress));
    const introOpacity =
      progress < INTRO_END ? 0.035 : lerp(mode.compact ? 0.06 : 0.045, 0.22, handoff);
    const handoffOpacity = (1 - assembledFade) * (mode.compact ? 0.26 : 0.22);
    const baseOpacity = progress < HANDOFF_END ? introOpacity : handoffOpacity;
    const revealOpacity =
      reveal === 'intro2d' ? 1 : reveal === 'handoff' ? 0.92 : 0.74;
    const opacity = this.reducedMotion ? baseOpacity * 0.84 : baseOpacity * revealOpacity;
    const anchorMap = new Map(anchors.map((entry) => [entry.id, entry.anchor]));
    const centerAnchor = anchorMap.get('blueprint-center');
    const rightAnchor = anchorMap.get('blueprint-right');
    const topAnchor = anchorMap.get('blueprint-top');

    this.root.style.opacity = opacity.toFixed(3);

    if (centerAnchor && rightAnchor && topAnchor) {
      const center = project(centerAnchor);
      const right = project(rightAnchor);
      const top = project(topAnchor);
      const xBasisX = (right.x - center.x) / BLUEPRINT_RADIUS;
      const xBasisY = (right.y - center.y) / BLUEPRINT_RADIUS;
      const yBasisX = (center.x - top.x) / BLUEPRINT_RADIUS;
      const yBasisY = (center.y - top.y) / BLUEPRINT_RADIUS;
      const xScale = Math.hypot(xBasisX, xBasisY);
      const yScale = Math.hypot(yBasisX, yBasisY);
      const averageScale = (xScale + yScale) * 0.5;
      const normalizedX = xScale === 0 ? [1, 0] : [xBasisX / xScale, xBasisY / xScale];
      const normalizedY = yScale === 0 ? [0, 1] : [yBasisX / yScale, yBasisY / yScale];
      const correctedXScale = lerp(averageScale, xScale, BLUEPRINT_PERSPECTIVE_MIX);
      const correctedYScale = lerp(averageScale, yScale, BLUEPRINT_PERSPECTIVE_MIX);
      const blueprintScale = mode.compact
        ? lerp(0.44, 0.56, handoff)
        : lerp(0.38, 0.52, handoff);
      const matrix = [
        normalizedX[0] * correctedXScale * blueprintScale,
        normalizedX[1] * correctedXScale * blueprintScale,
        normalizedY[0] * correctedYScale * blueprintScale,
        normalizedY[1] * correctedYScale * blueprintScale,
        center.x + lerp(0, mode.compact ? 12 : -2, handoff),
        center.y + lerp(0, mode.compact ? 18 : 10, handoff),
      ];

      this.deviceGroup.setAttribute(
        'transform',
        `matrix(${matrix.map((value) => value.toFixed(5)).join(' ')})`,
      );
      return;
    }

    const anchorX = mode.compact ? this.width * 0.56 : this.width * 0.7;
    const anchorY = mode.compact ? this.height * 0.38 : this.height * 0.5;
    const fallbackScale = (mode.compact ? 0.72 : 0.88) * lerp(0.7, 0.9, handoff);

    this.deviceGroup.setAttribute(
      'transform',
      `translate(${anchorX.toFixed(2)} ${anchorY.toFixed(2)}) scale(${fallbackScale.toFixed(4)})`,
    );
  }

  dispose() {
    this.root.remove();
  }

  private buildBlueprint() {
    const traces = svgEl('g');
    const fills = svgEl('g');
    const bars = svgEl('g');
    const dots = svgEl('g');

    traces.setAttribute('class', 'engine-blueprint__traces');
    fills.setAttribute('class', 'engine-blueprint__fills');
    bars.setAttribute('class', 'engine-blueprint__signal');
    dots.setAttribute('class', 'engine-blueprint__dots');

    fills.append(
      this.createCircleFill(0, 0, 110, 'engine-blueprint__wash'),
      this.createCircleFill(0, 0, 86, 'engine-blueprint__disc'),
      this.createCircleFill(0, 0, 64, 'engine-blueprint__disc'),
      this.createCircleFill(0, 0, 36, 'engine-blueprint__disc'),
      this.createCircleFill(0, 0, 22, 'engine-blueprint__disc'),
      this.createCircleFill(0, 0, 10, 'engine-blueprint__hub'),
    );

    traces.append(
      this.createTraceEllipse(0, 0, 156, 142, -4),
      this.createTraceEllipse(0, 0, 145, 130, -4),
      this.createTraceEllipse(0, 0, 114, 98, 18),
      this.createTraceEllipse(0, 0, 92, 76, -26),
      this.createTraceCircle(0, 0, 74),
      this.createTraceCircle(0, 0, 40),
      this.createTraceCircle(0, 0, 26),
      this.createTraceCircle(0, 0, 18),
      this.createTraceRect(-171, -20, 30, 40),
      this.createTraceRect(141, -20, 30, 40),
      this.createTraceRect(-21, -103, 42, 14),
      this.createTraceRect(-17, 76, 34, 64),
      this.createTraceRect(-108, 154, 40, 34, -6),
      this.createTraceRect(68, 154, 40, 34, 6),
      this.createTracePath('M -124 -54 L -118 24 L -88 176'),
      this.createTracePath('M 124 -54 L 118 24 L 88 176'),
      this.createTracePath('M -92 142 L 92 142'),
      this.createTracePath('M -78 20 L -54 134'),
      this.createTracePath('M 78 20 L 54 134'),
      this.createTracePath('M -58 18 L 58 -12'),
      this.createTracePath('M -44 6 L 46 -18'),
      this.createTracePath('M -12 -54 L 12 56'),
      this.createTraceRect(-27, -8, 54, 16, 0),
      this.createTraceRect(-22, -4, 44, 8, 0),
      this.createTraceRect(-25, -1.2, 50, 2.4, 0),
      this.createTraceRect(-1.2, -25, 2.4, 50, 0),
    );

    for (let index = 0; index < 8; index += 1) {
      const angle = lerp(-2.42, -0.68, index / 7);
      const innerRadius = 148;
      const outerRadius = 160;

      traces.append(
        this.createTracePath(
          `M ${(Math.cos(angle) * innerRadius).toFixed(2)} ${(Math.sin(angle) * innerRadius).toFixed(2)} L ${(Math.cos(angle) * outerRadius).toFixed(2)} ${(Math.sin(angle) * outerRadius).toFixed(2)}`,
        ),
      );
    }

    for (let index = 0; index < 6; index += 1) {
      const angle = lerp(0.18, Math.PI * 2 + 0.18, index / 6);
      const innerRadius = 68;
      const outerRadius = 82;

      traces.append(
        this.createTracePath(
          `M ${(Math.cos(angle) * innerRadius).toFixed(2)} ${(Math.sin(angle) * innerRadius).toFixed(2)} L ${(Math.cos(angle) * outerRadius).toFixed(2)} ${(Math.sin(angle) * outerRadius).toFixed(2)}`,
        ),
      );
    }

    for (let index = 0; index < 15; index += 1) {
      const bar = svgEl('rect');
      const normalized = index / 14;
      const edgeFalloff = Math.abs(normalized - 0.5) * 2;
      const height = 3.8 - edgeFalloff * 0.8;
      const x = lerp(-15, 15, normalized) - 0.8;

      bar.setAttribute('class', 'engine-blueprint__signal-bar');
      bar.setAttribute('x', `${x}`);
      bar.setAttribute('y', `${-height * 0.5}`);
      bar.setAttribute('width', '1.6');
      bar.setAttribute('height', `${height}`);
      bar.style.opacity = '0';
      bar.style.transform = 'scaleY(0.08)';
      bars.append(bar);
      this.signalBars.push(bar);
    }

    for (let index = 0; index < 6; index += 1) {
      const dot = svgEl('circle');
      const angle = -0.72 + index * 1.02;
      const radius = 72;

      dot.setAttribute('class', 'engine-blueprint__dot');
      dot.setAttribute('cx', `${Math.cos(angle) * radius}`);
      dot.setAttribute('cy', `${Math.sin(angle) * radius * 0.72}`);
      dot.setAttribute('r', `${index % 2 === 0 ? 2.1 : 1.6}`);
      dot.style.opacity = '0';
      dots.append(dot);
      this.orbitDots.push(dot);
    }

    this.deviceGroup.append(fills, traces, bars, dots);
  }

  private createCircleFill(cx: number, cy: number, radius: number, className: string) {
    const circle = svgEl('circle');

    circle.setAttribute('class', className);
    circle.setAttribute('cx', `${cx}`);
    circle.setAttribute('cy', `${cy}`);
    circle.setAttribute('r', `${radius}`);
    return circle;
  }

  private createTraceCircle(cx: number, cy: number, radius: number) {
    const circle = svgEl('circle');

    circle.setAttribute('class', 'engine-blueprint__trace');
    circle.setAttribute('cx', `${cx}`);
    circle.setAttribute('cy', `${cy}`);
    circle.setAttribute('r', `${radius}`);
    this.traceElements.push(circle);
    return circle;
  }

  private createTraceRect(
    x: number,
    y: number,
    width: number,
    height: number,
    rotate = 0,
  ) {
    const rect = svgEl('rect');

    rect.setAttribute('class', 'engine-blueprint__trace');
    rect.setAttribute('x', `${x}`);
    rect.setAttribute('y', `${y}`);
    rect.setAttribute('width', `${width}`);
    rect.setAttribute('height', `${height}`);

    if (rotate !== 0) {
      rect.setAttribute(
        'transform',
        `rotate(${rotate} ${x + width / 2} ${y + height / 2})`,
      );
    }

    this.traceElements.push(rect);
    return rect;
  }

  private createTraceEllipse(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    rotate: number,
  ) {
    const ellipse = svgEl('ellipse');

    ellipse.setAttribute('class', 'engine-blueprint__trace');
    ellipse.setAttribute('cx', `${cx}`);
    ellipse.setAttribute('cy', `${cy}`);
    ellipse.setAttribute('rx', `${rx}`);
    ellipse.setAttribute('ry', `${ry}`);
    ellipse.setAttribute('transform', `rotate(${rotate})`);
    this.traceElements.push(ellipse);
    return ellipse;
  }

  private createTracePath(d: string) {
    const path = svgEl('path');

    path.setAttribute('class', 'engine-blueprint__trace');
    path.setAttribute('d', d);
    this.traceElements.push(path);
    return path;
  }

  private syncTraceLengths() {
    this.traceElements.forEach((element) => {
      const length = element.getTotalLength();

      element.style.strokeDasharray = `${length}`;
      element.style.strokeDashoffset = `${length}`;
      element.style.opacity = '0.18';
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
          opacity: [0.18, 1],
          duration: 760,
        },
        stagger(18),
      )
      .add(
        this.signalBars,
        {
          opacity: [0, 1],
          scaleY: ['0.08', '1'],
          duration: 640,
        },
        180,
      )
      .add(
        this.orbitDots,
        {
          opacity: [0, 0.95],
          duration: 340,
        },
        stagger(28, { start: 280 }),
      )
      .init();
  }

  private finishIntro() {
    this.traceElements.forEach((element) => {
      element.style.strokeDashoffset = '0';
      element.style.opacity = '1';
    });

    this.signalBars.forEach((bar) => {
      bar.style.opacity = '1';
      bar.style.transform = 'scaleY(1)';
    });

    this.orbitDots.forEach((dot) => {
      dot.style.opacity = '0.95';
    });
  }
}
