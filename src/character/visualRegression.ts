import type { BodyStage, CharacterAnimationName } from './types';
import { BODY_STAGES } from './types';

export const VISUAL_REGRESSION_ANIMATIONS = [
  'idle',
  'walking',
  'running',
  'jumping',
  'celebrating',
  'dancing',
  'sleeping',
  'eatingBroccoli',
  'transforming',
  'waving',
  'surprised',
  'tired',
] as const satisfies readonly CharacterAnimationName[];

export const CRITICAL_VISUAL_POSES = [
  { id: 'start', progress: 0 },
  { id: 'arm-extreme', progress: 0.18 },
  { id: 'leg-extreme', progress: 0.32 },
  { id: 'bend', progress: 0.44 },
  { id: 'apex', progress: 0.56 },
  { id: 'landing', progress: 0.7 },
  { id: 'turn', progress: 0.84 },
  { id: 'end', progress: 1 },
] as const;

export type CriticalVisualPoseId = typeof CRITICAL_VISUAL_POSES[number]['id'];

export interface VisualRegressionCase {
  id: string;
  itemId: string;
  bodyStage: BodyStage;
  animationName: typeof VISUAL_REGRESSION_ANIMATIONS[number];
  poseId: CriticalVisualPoseId;
  progress: number;
  screenshotName: string;
  route: string;
}

function stageFileName(stage: BodyStage): string {
  return stage < 0 ? `neg-${Math.abs(stage)}` : stage > 0 ? `pos-${stage}` : 'zero';
}

export function visualRegressionCaseId(
  itemId: string,
  bodyStage: BodyStage,
  animationName: CharacterAnimationName,
  poseId: string,
): string {
  return `${itemId}__stage-${stageFileName(bodyStage)}__${animationName}__${poseId}`;
}

export function buildVisualRegressionMatrix(
  itemIds: readonly string[],
): readonly VisualRegressionCase[] {
  return itemIds.flatMap((itemId) =>
    BODY_STAGES.flatMap((bodyStage) =>
      VISUAL_REGRESSION_ANIMATIONS.flatMap((animationName) =>
        CRITICAL_VISUAL_POSES.map(({ id: poseId, progress }) => {
          const id = visualRegressionCaseId(itemId, bodyStage, animationName, poseId);
          const query = new URLSearchParams({
            item: itemId,
            stage: String(bodyStage),
            animation: animationName,
            progress: String(progress),
            speed: '1',
          });
          return {
            id,
            itemId,
            bodyStage,
            animationName,
            poseId,
            progress,
            screenshotName: `${id}.png`,
            route: `/dev/clothing-lab?${query.toString()}`,
          };
        }),
      ),
    ),
  );
}

export interface GeometrySnapshotPoint {
  x: number;
  y: number;
}

export interface GeometrySnapshotAttachment {
  id: string;
  slot: string;
  order: number;
  vertices: readonly GeometrySnapshotPoint[];
}

export interface GeometrySnapshot {
  caseId: string;
  attachments: readonly GeometrySnapshotAttachment[];
  hiddenBodyRegions: readonly string[];
  drawOrder: readonly string[];
}

export const VISUAL_PIXEL_TOLERANCE = 0.75;
export const VISUAL_MAX_DIFF_PIXEL_RATIO = 0.001;

function quantize(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Shared golden payload used before pixel capture to catch bone/mesh drift. */
export function createGeometrySnapshot(
  caseId: string,
  plan: import('./renderPlan').CharacterRenderPlan,
): GeometrySnapshot {
  return {
    caseId,
    attachments: plan.attachments.map((attachment) => ({
      id: `${attachment.itemId}/${attachment.attachment.id}`,
      slot: attachment.slotName,
      order: attachment.layerOrder,
      vertices: attachment.vertices.map((point) => ({
        x: quantize(point.x),
        y: quantize(point.y),
      })),
    })),
    hiddenBodyRegions: [...plan.hiddenBodyRegions].sort(),
    drawOrder: [...plan.drawOrder],
  };
}

export interface GeometryComparison {
  passed: boolean;
  maximumPointDelta: number;
  attachmentMismatch: boolean;
}

export function compareGeometrySnapshots(
  expected: GeometrySnapshot,
  actual: GeometrySnapshot,
  pointTolerance = VISUAL_PIXEL_TOLERANCE,
): GeometryComparison {
  let maximumPointDelta = 0;
  let attachmentMismatch = expected.attachments.length !== actual.attachments.length;

  for (let index = 0; index < Math.min(expected.attachments.length, actual.attachments.length); index += 1) {
    const left = expected.attachments[index];
    const right = actual.attachments[index];
    if (
      left.id !== right.id ||
      left.slot !== right.slot ||
      left.order !== right.order ||
      left.vertices.length !== right.vertices.length
    ) attachmentMismatch = true;
    for (let pointIndex = 0; pointIndex < Math.min(left.vertices.length, right.vertices.length); pointIndex += 1) {
      const delta = Math.hypot(
        left.vertices[pointIndex].x - right.vertices[pointIndex].x,
        left.vertices[pointIndex].y - right.vertices[pointIndex].y,
      );
      maximumPointDelta = Math.max(maximumPointDelta, delta);
    }
  }

  const metadataMismatch =
    expected.hiddenBodyRegions.join('|') !== actual.hiddenBodyRegions.join('|') ||
    expected.drawOrder.join('|') !== actual.drawOrder.join('|');
  return {
    passed: !attachmentMismatch && !metadataMismatch && maximumPointDelta <= pointTolerance,
    maximumPointDelta,
    attachmentMismatch: attachmentMismatch || metadataMismatch,
  };
}

