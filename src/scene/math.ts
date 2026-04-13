import { Vector3 } from 'three';
import type { VectorTuple } from './types.ts';

export const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value));

export const lerp = (from: number, to: number, amount: number) =>
  from + (to - from) * amount;

export const easeOut = (value: number) => 1 - Math.pow(1 - value, 3);

export const easeInOut = (value: number) =>
  value < 0.5
    ? 4 * value * value * value
    : 1 - Math.pow(-2 * value + 2, 3) / 2;

export const smoothStep = (edge0: number, edge1: number, value: number) => {
  const normalized = clamp((value - edge0) / (edge1 - edge0));
  return normalized * normalized * (3 - 2 * normalized);
};

export const vectorFromTuple = (tuple: VectorTuple, target = new Vector3()) =>
  target.set(tuple[0], tuple[1], tuple[2]);
