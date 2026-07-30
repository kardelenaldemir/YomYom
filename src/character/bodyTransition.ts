import { BODY_STAGES, type BodyStage } from './types';

export const BODY_STAGE_TRANSITION_DURATION_MS = 360;

export interface BodyStageTransition {
  fromStage: BodyStage;
  toStage: BodyStage;
  progress: number;
  durationMs: number;
  preloadStages: readonly BodyStage[];
  complete: boolean;
}

export function getBodyStagePreloadWindow(stage: BodyStage): readonly BodyStage[] {
  const index = BODY_STAGES.indexOf(stage);
  return BODY_STAGES.slice(Math.max(0, index - 1), Math.min(BODY_STAGES.length, index + 2));
}

export function createBodyStageTransition(
  fromStage: BodyStage,
  toStage: BodyStage,
  durationMs = BODY_STAGE_TRANSITION_DURATION_MS,
): BodyStageTransition {
  return {
    fromStage,
    toStage,
    durationMs: Math.max(1, durationMs),
    progress: fromStage === toStage ? 1 : 0,
    preloadStages: Array.from(new Set([
      ...getBodyStagePreloadWindow(fromStage),
      ...getBodyStagePreloadWindow(toStage),
    ])),
    complete: fromStage === toStage,
  };
}

export function advanceBodyStageTransition(
  transition: BodyStageTransition,
  elapsedMs: number,
): BodyStageTransition {
  const progress = Math.max(0, Math.min(1, elapsedMs / transition.durationMs));
  return { ...transition, progress, complete: progress >= 1 };
}

