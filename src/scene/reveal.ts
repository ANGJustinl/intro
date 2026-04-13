import { clamp } from './math.ts';
import { COMPACT_BREAKPOINT } from './scene-config.ts';
import type { SceneLayout, SceneRevealPhase } from './types.ts';

export const INTRO_END = 0.18;
export const HANDOFF_END = 0.38;
export const ASSEMBLED_END = 0.48;
export const EXPLODED_END = 0.72;

export const getSceneRevealPhase = (progress: number): SceneRevealPhase => {
  if (progress < INTRO_END) {
    return 'intro2d';
  }

  if (progress < HANDOFF_END) {
    return 'handoff';
  }

  if (progress < ASSEMBLED_END) {
    return 'assembled';
  }

  if (progress < EXPLODED_END) {
    return 'exploded';
  }

  return 'atlas';
};

export const getSceneLayout = (width: number): SceneLayout =>
  width <= COMPACT_BREAKPOINT ? 'compact' : 'desktop';

export const rangeProgress = (start: number, end: number, value: number) => {
  if (end <= start) {
    return value >= end ? 1 : 0;
  }

  return clamp((value - start) / (end - start));
};
