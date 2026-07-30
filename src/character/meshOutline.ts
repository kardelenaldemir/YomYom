import type { Point2D } from './types';

/**
 * Skinned garments are tessellated so they can deform with the bones, but the
 * tessellation is an implementation detail: drawing every triangle makes the
 * seams visible and the garment reads as faceted patchwork. Filling the
 * silhouette instead keeps the deformation while presenting one smooth shape.
 *
 * A boundary edge is used by exactly one triangle. Following those edges in the
 * winding order of their owning triangle walks the silhouette loop.
 */

function edgeKey(from: number, to: number): string {
  return from < to ? `${from}:${to}` : `${to}:${from}`;
}

/**
 * Ribbon meshes alternate left/right samples along a centreline, so the
 * perimeter is every left sample followed by every right sample in reverse.
 */
function ribbonOrder(vertexCount: number): readonly number[] {
  const left: number[] = [];
  const right: number[] = [];
  for (let index = 0; index < vertexCount; index += 2) left.push(index);
  for (let index = 1; index < vertexCount; index += 2) right.push(index);
  return [...left, ...right.reverse()];
}

function computeOutlineOrder(
  vertexCount: number,
  triangleIndices: readonly number[],
): readonly number[] {
  if (vertexCount < 3) return ribbonOrder(vertexCount);

  const usageByEdge = new Map<string, number>();
  const directedEdges: [number, number][] = [];

  for (let index = 0; index + 2 < triangleIndices.length; index += 3) {
    const corners = [
      triangleIndices[index],
      triangleIndices[index + 1],
      triangleIndices[index + 2],
    ];
    if (corners.some((corner) => corner < 0 || corner >= vertexCount)) continue;

    for (let corner = 0; corner < 3; corner += 1) {
      const from = corners[corner];
      const to = corners[(corner + 1) % 3];
      if (from === to) continue;
      const key = edgeKey(from, to);
      usageByEdge.set(key, (usageByEdge.get(key) ?? 0) + 1);
      directedEdges.push([from, to]);
    }
  }

  const nextVertex = new Map<number, number>();
  for (const [from, to] of directedEdges) {
    if (usageByEdge.get(edgeKey(from, to)) === 1) nextVertex.set(from, to);
  }
  if (nextVertex.size < 3) return ribbonOrder(vertexCount);

  // The lowest index keeps the walk deterministic across runs and snapshots.
  let current = Math.min(...nextVertex.keys());
  const loop: number[] = [];
  const visited = new Set<number>();

  while (!visited.has(current)) {
    visited.add(current);
    loop.push(current);
    const step = nextVertex.get(current);
    if (step === undefined) break;
    current = step;
  }

  // A partial walk means the triangulation is not a single closed fan; the
  // ribbon perimeter stays a truthful silhouette for the shapes we author.
  return loop.length >= 3 && loop.length === nextVertex.size
    ? loop
    : ribbonOrder(vertexCount);
}

/**
 * Topology is authored once per mesh and never changes while the mesh deforms,
 * so the walk is cached against the triangle list it was derived from.
 */
const orderByTriangleList = new WeakMap<object, readonly number[]>();

export function resolveMeshOutlineOrder(
  vertexCount: number,
  triangleIndices: readonly number[],
): readonly number[] {
  const cacheKey = triangleIndices as unknown as object;
  const cached = orderByTriangleList.get(cacheKey);
  if (cached) return cached;

  const order = computeOutlineOrder(vertexCount, triangleIndices);
  orderByTriangleList.set(cacheKey, order);
  return order;
}

/** Silhouette points of an already skinned mesh, in perimeter order. */
export function resolveMeshOutline(
  vertices: readonly Point2D[],
  triangleIndices: readonly number[],
): readonly Point2D[] {
  const order = resolveMeshOutlineOrder(vertices.length, triangleIndices);
  const outline: Point2D[] = [];
  for (const index of order) {
    const point = vertices[index];
    if (point) outline.push(point);
  }
  return outline;
}
