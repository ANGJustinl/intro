import type { Object3D } from 'three';
import { ARCHIVE_LABELS, OBSERVATION_METRICS } from './scene-config.ts';
import { clamp, easeOut } from './math.ts';
import { EXPLODED_END, rangeProgress } from './reveal.ts';
import type {
  PresentationState,
  RenderMode,
  SceneLayer,
  SceneRevealPhase,
} from './types.ts';

type ProjectedPoint = {
  x: number;
  y: number;
};

type AnchorEntry = {
  id: string;
  anchor: Object3D;
};

type WaypointRuntime = {
  anchor: string;
  side: 'left' | 'right';
  group: SVGGElement;
  path: SVGPathElement;
  text: SVGTextElement;
};

type MetricRuntime = {
  anchor: string;
  offsetX: number;
  offsetY: number;
  group: SVGGElement;
  dot: SVGCircleElement;
  text: SVGTextElement;
};

export class OverlayHud implements SceneLayer {
  readonly root = document.createElementNS('http://www.w3.org/2000/svg', 'svg');

  private readonly archiveLabels: WaypointRuntime[];

  private readonly observationMetrics: MetricRuntime[];

  private width = 1;

  private height = 1;

  constructor() {
    this.root.classList.add('engine-hud');

    this.archiveLabels = ARCHIVE_LABELS.map((config) => {
      const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');

      group.setAttribute('class', `engine-hud__callout engine-hud__callout--${config.side}`);
      path.setAttribute('class', 'engine-hud__callout-line');
      text.setAttribute('class', 'engine-hud__callout-text');
      text.textContent = config.label;
      group.append(path, text);

      return {
        anchor: config.anchor,
        side: config.side,
        group,
        path,
        text,
      };
    });

    this.observationMetrics = OBSERVATION_METRICS.map((metric) => {
      const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');

      group.setAttribute('class', 'engine-hud__metric');
      dot.setAttribute('class', 'engine-hud__metric-dot');
      dot.setAttribute('r', '5');
      dot.setAttribute('fill', metric.color);
      text.setAttribute('class', 'engine-hud__metric-text');
      text.textContent = metric.value;
      group.append(dot, text);

      return {
        anchor: metric.anchor,
        offsetX: metric.offset[0],
        offsetY: metric.offset[1],
        group,
        dot,
        text,
      };
    });

    this.root.append(
      ...this.archiveLabels.map((entry) => entry.group),
      ...this.observationMetrics.map((entry) => entry.group),
    );
  }

  mount(root: HTMLElement) {
    root.append(this.root);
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
    const anchorMap = new Map(anchors.map((entry) => [entry.id, entry.anchor]));
    const explodedReveal = easeOut(rangeProgress(0.48, 0.68, progress));
    const calloutFade = 1 - easeOut(rangeProgress(EXPLODED_END, 0.86, progress));
    const atlasReveal = easeOut(rangeProgress(0.76, 0.9, progress));
    const canShowCallouts = reveal === 'exploded' || reveal === 'atlas';
    const calloutStrength = canShowCallouts ? explodedReveal * calloutFade : 0;
    const rightLimit = mode.compact ? 2 : 3;
    const leftLimit = 2;
    const rightStartX = this.width - (mode.compact ? 188 : 248);
    const rightStartY = mode.compact ? 158 : 142;
    const leftStartX = mode.compact ? 82 : 146;
    const leftStartY = this.height - (mode.compact ? 212 : 188);
    let rightIndex = 0;
    let leftIndex = 0;

    this.archiveLabels.forEach((entry) => {
      const anchor = anchorMap.get(entry.anchor);

      if (!anchor) {
        entry.group.style.opacity = '0';
        return;
      }

      const point = project(anchor);
      const isRight = entry.side === 'right';
      const localIndex = isRight ? rightIndex++ : leftIndex++;
      const allowed = localIndex < (isRight ? rightLimit : leftLimit);
      const visible = clamp((allowed ? calloutStrength : 0) - localIndex * 0.09);
      const targetX = isRight ? rightStartX : leftStartX;
      const targetY = (isRight ? rightStartY : leftStartY) + localIndex * (mode.compact ? 36 : 34);
      const elbowX = isRight
        ? Math.max(point.x + (mode.compact ? 30 : 42), targetX - 48)
        : Math.min(point.x - (mode.compact ? 30 : 44), targetX + 108);
      const finalX = isRight ? targetX : targetX + 98;

      entry.group.style.opacity = visible.toFixed(3);
      entry.path.setAttribute(
        'd',
        `M ${point.x.toFixed(2)} ${point.y.toFixed(2)} L ${elbowX.toFixed(2)} ${point.y.toFixed(2)} L ${targetX.toFixed(2)} ${targetY.toFixed(2)} L ${finalX.toFixed(2)} ${targetY.toFixed(2)}`,
      );
      entry.text.setAttribute('x', `${finalX}`);
      entry.text.setAttribute('y', `${targetY + 3}`);
      entry.text.setAttribute('text-anchor', isRight ? 'start' : 'end');
    });

    this.observationMetrics.forEach((metric, index) => {
      const anchor = anchorMap.get(metric.anchor);

      if (!anchor) {
        metric.group.style.opacity = '0';
        return;
      }

      const point = project(anchor);
      const x = point.x + metric.offsetX * (mode.compact ? 0.62 : 0.82);
      const y = point.y + metric.offsetY * (mode.compact ? 0.62 : 0.82);
      const visible = reveal === 'atlas' ? clamp(atlasReveal - index * 0.1) : 0;

      metric.group.style.opacity = visible.toFixed(3);
      metric.dot.setAttribute('cx', x.toFixed(2));
      metric.dot.setAttribute('cy', y.toFixed(2));
      metric.text.setAttribute('x', (x + 14).toFixed(2));
      metric.text.setAttribute('y', (y + 6).toFixed(2));
    });
  }

  dispose() {
    this.root.remove();
  }
}
