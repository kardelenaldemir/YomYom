import type { Point2D } from '@/character';

/** Shared drawing helpers for the rig renderer's illustration layer. */

interface Rgb {
  r: number;
  g: number;
  b: number;
}

function clampChannel(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function parseHex(color: string): Rgb {
  const hex = color.replace('#', '');
  const full = hex.length === 3
    ? hex.split('').map((character) => character + character).join('')
    : hex;
  const value = Number.parseInt(full, 16);
  return Number.isFinite(value) && full.length === 6
    ? { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 }
    : { r: 120, g: 185, b: 104 };
}

function toHex({ r, g, b }: Rgb): string {
  return `#${[r, g, b]
    .map((channel) => clampChannel(channel).toString(16).padStart(2, '0'))
    .join('')}`;
}

/** Positive amounts lighten toward white, negative amounts deepen toward black. */
export function shade(color: string, amount: number): string {
  const { r, g, b } = parseHex(color);
  const target = amount >= 0 ? 255 : 0;
  const ratio = Math.min(1, Math.abs(amount));
  return toHex({
    r: r + (target - r) * ratio,
    g: g + (target - g) * ratio,
    b: b + (target - b) * ratio,
  });
}

function format(value: number): string {
  return Number.isFinite(value) ? value.toFixed(2) : '0';
}

export function polygonPoints(points: readonly Point2D[]): string {
  return points.map((point) => `${format(point.x)},${format(point.y)}`).join(' ');
}

/**
 * Catmull-Rom through every silhouette point, converted to cubic segments.
 * Control handles are clamped against the segment they belong to so a tight
 * corner relaxes into fabric instead of ballooning outside the body.
 */
export function smoothClosedPath(
  points: readonly Point2D[],
  tension = 0.9,
): string {
  if (points.length < 3) {
    if (points.length === 0) return '';
    const [first] = points;
    const rest = points.slice(1).map((point) => `L ${format(point.x)} ${format(point.y)}`);
    return `M ${format(first.x)} ${format(first.y)} ${rest.join(' ')} Z`;
  }

  const total = points.length;
  const at = (index: number): Point2D => points[(index + total) % total];
  const segments: string[] = [
    `M ${format(points[0].x)} ${format(points[0].y)}`,
  ];

  for (let index = 0; index < total; index += 1) {
    const previous = at(index - 1);
    const start = at(index);
    const end = at(index + 1);
    const following = at(index + 2);

    const spanX = end.x - start.x;
    const spanY = end.y - start.y;
    const span = Math.hypot(spanX, spanY);
    const limit = span * 0.4;

    const firstX = (end.x - previous.x) * (tension / 6);
    const firstY = (end.y - previous.y) * (tension / 6);
    const secondX = (following.x - start.x) * (tension / 6);
    const secondY = (following.y - start.y) * (tension / 6);

    const firstLength = Math.hypot(firstX, firstY) || 1;
    const secondLength = Math.hypot(secondX, secondY) || 1;
    const firstScale = Math.min(1, limit / firstLength);
    const secondScale = Math.min(1, limit / secondLength);

    const controlOneX = start.x + firstX * firstScale;
    const controlOneY = start.y + firstY * firstScale;
    const controlTwoX = end.x - secondX * secondScale;
    const controlTwoY = end.y - secondY * secondScale;

    segments.push(
      `C ${format(controlOneX)} ${format(controlOneY)} ${format(controlTwoX)} ${format(controlTwoY)} ${format(end.x)} ${format(end.y)}`,
    );
  }

  segments.push('Z');
  return segments.join(' ');
}

/**
 * Deterministic floret bubbles, expressed as fractions of the cluster radius so
 * a broccoli crown reads as many small buds rather than four flat discs.
 */
export const FLORET_BUBBLES: readonly {
  x: number;
  y: number;
  r: number;
  tint: number;
}[] = [
  { x: 0, y: 0.06, r: 0.62, tint: 0 },
  { x: -0.5, y: -0.2, r: 0.5, tint: 0.14 },
  { x: 0.5, y: -0.22, r: 0.48, tint: 0.1 },
  { x: -0.06, y: -0.5, r: 0.52, tint: 0.22 },
  { x: -0.58, y: 0.26, r: 0.38, tint: -0.08 },
  { x: 0.58, y: 0.24, r: 0.36, tint: -0.12 },
  { x: 0.24, y: 0.46, r: 0.34, tint: -0.16 },
  { x: -0.28, y: 0.46, r: 0.32, tint: -0.14 },
];
