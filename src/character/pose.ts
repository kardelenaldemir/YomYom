import { getAnimationClip } from './animations';
import { getBodyRigProfile } from './bodyProfiles';
import {
  ANCHOR_DEFINITIONS,
  BONE_DEFINITIONS,
  BONE_NAMES,
  DEFAULT_DRAW_ORDER,
  SKELETON_VERSION,
} from './skeleton';
import type {
  AnchorName,
  AnimationClip,
  AnimationSample,
  BodyRigProfile,
  BodyStage,
  BoneName,
  CharacterAnimationName,
  Matrix2D,
  Point2D,
  ResolvedAnchorPose,
  ResolvedBonePose,
  RigPose,
  RigSlotName,
  Transform2D,
  Transform2DDelta,
} from './types';

const IDENTITY_TRANSFORM: Transform2D = {
  x: 0,
  y: 0,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  opacity: 1,
};

export const IDENTITY_MATRIX_2D: Matrix2D = {
  a: 1,
  b: 0,
  c: 0,
  d: 1,
  tx: 0,
  ty: 0,
};

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function lerp(from: number, to: number, amount: number): number {
  return from + (to - from) * amount;
}

function interpolateAngle(from: number, to: number, amount: number): number {
  const delta = ((to - from + 540) % 360) - 180;
  return from + delta * amount;
}

function deltaValue(
  transform: Transform2DDelta | undefined,
  key: keyof Transform2D,
): number {
  const value = transform?.[key];
  if (value !== undefined) return value;
  return key === 'scaleX' || key === 'scaleY' || key === 'opacity' ? 1 : 0;
}

function completeDelta(transform?: Transform2DDelta): Transform2D {
  return {
    x: deltaValue(transform, 'x'),
    y: deltaValue(transform, 'y'),
    rotation: deltaValue(transform, 'rotation'),
    scaleX: deltaValue(transform, 'scaleX'),
    scaleY: deltaValue(transform, 'scaleY'),
    opacity: deltaValue(transform, 'opacity'),
  };
}

function interpolateTransform(
  from: Transform2D,
  to: Transform2D,
  amount: number,
): Transform2D {
  return {
    x: lerp(from.x, to.x, amount),
    y: lerp(from.y, to.y, amount),
    rotation: interpolateAngle(from.rotation, to.rotation, amount),
    scaleX: lerp(from.scaleX, to.scaleX, amount),
    scaleY: lerp(from.scaleY, to.scaleY, amount),
    opacity: lerp(from.opacity, to.opacity, amount),
  };
}

export function transformToMatrix(transform: Transform2D): Matrix2D {
  const radians = transform.rotation * Math.PI / 180;
  const cosine = Math.cos(radians);
  const sine = Math.sin(radians);

  return {
    a: cosine * transform.scaleX,
    b: sine * transform.scaleX,
    c: -sine * transform.scaleY,
    d: cosine * transform.scaleY,
    tx: transform.x,
    ty: transform.y,
  };
}

export function multiplyMatrix2D(left: Matrix2D, right: Matrix2D): Matrix2D {
  return {
    a: left.a * right.a + left.c * right.b,
    b: left.b * right.a + left.d * right.b,
    c: left.a * right.c + left.c * right.d,
    d: left.b * right.c + left.d * right.d,
    tx: left.a * right.tx + left.c * right.ty + left.tx,
    ty: left.b * right.tx + left.d * right.ty + left.ty,
  };
}

export function applyMatrixToPoint(matrix: Matrix2D, point: Point2D): Point2D {
  return {
    x: matrix.a * point.x + matrix.c * point.y + matrix.tx,
    y: matrix.b * point.x + matrix.d * point.y + matrix.ty,
  };
}

export function invertMatrix2D(matrix: Matrix2D): Matrix2D {
  const determinant = matrix.a * matrix.d - matrix.b * matrix.c;
  if (Math.abs(determinant) < 1e-10) {
    throw new Error('Cannot invert a singular rig matrix.');
  }

  const inverseDeterminant = 1 / determinant;
  const a = matrix.d * inverseDeterminant;
  const b = -matrix.b * inverseDeterminant;
  const c = -matrix.c * inverseDeterminant;
  const d = matrix.a * inverseDeterminant;

  return {
    a,
    b,
    c,
    d,
    tx: -(a * matrix.tx + c * matrix.ty),
    ty: -(b * matrix.tx + d * matrix.ty),
  };
}

/** Convenient mesh-skinning aliases. */
export const multiplyMatrices = multiplyMatrix2D;
export const applyMatrix = applyMatrixToPoint;
export const invertMatrix = invertMatrix2D;

export function interpolateMatrix2D(
  from: Matrix2D,
  to: Matrix2D,
  amount: number,
): Matrix2D {
  const safeAmount = clamp01(amount);
  return {
    a: lerp(from.a, to.a, safeAmount),
    b: lerp(from.b, to.b, safeAmount),
    c: lerp(from.c, to.c, safeAmount),
    d: lerp(from.d, to.d, safeAmount),
    tx: lerp(from.tx, to.tx, safeAmount),
    ty: lerp(from.ty, to.ty, safeAmount),
  };
}

function animationClip(animation: CharacterAnimationName | AnimationClip): AnimationClip {
  return typeof animation === 'string' ? getAnimationClip(animation) : animation;
}

function resolveDrawOrder(clip: AnimationClip, progress: number): readonly RigSlotName[] {
  let drawOrder: readonly RigSlotName[] = DEFAULT_DRAW_ORDER;
  for (const keyframe of clip.drawOrderKeyframes ?? []) {
    if (keyframe.progress > progress) break;
    drawOrder = keyframe.slotOrder;
  }
  return drawOrder;
}

export function sampleAnimation(
  animation: CharacterAnimationName | AnimationClip,
  progress: number,
): AnimationSample {
  const clip = animationClip(animation);
  const safeProgress = clamp01(progress);
  const keyframes = clip.keyframes;

  if (keyframes.length === 0) {
    throw new Error(`Animation ${clip.name} has no keyframes.`);
  }

  let from = keyframes[0];
  let to = keyframes[keyframes.length - 1];

  if (safeProgress <= from.progress) {
    to = from;
  } else if (safeProgress >= to.progress) {
    from = to;
  } else {
    for (let index = 1; index < keyframes.length; index += 1) {
      if (keyframes[index].progress >= safeProgress) {
        from = keyframes[index - 1];
        to = keyframes[index];
        break;
      }
    }
  }

  const interval = to.progress - from.progress;
  const amount = interval <= 0 ? 0 : (safeProgress - from.progress) / interval;
  const bones = {} as Record<BoneName, Transform2D>;

  for (const boneName of BONE_NAMES) {
    const fromTransform = completeDelta(from.bones[boneName]);
    const toTransform = completeDelta(to.bones[boneName]);
    bones[boneName] = interpolateTransform(fromTransform, toTransform, amount);
  }

  return {
    animationName: clip.name,
    progress: safeProgress,
    bones,
    drawOrder: resolveDrawOrder(clip, safeProgress),
  };
}

function composeRestPose(
  profile: BodyRigProfile,
  sample: AnimationSample,
): Record<BoneName, Transform2D> {
  const local = {} as Record<BoneName, Transform2D>;

  for (const boneName of BONE_NAMES) {
    const restPose = profile.bones[boneName];
    const delta = sample.bones[boneName] ?? IDENTITY_TRANSFORM;
    local[boneName] = {
      x: restPose.x + delta.x,
      y: restPose.y + delta.y,
      rotation: restPose.rotation + delta.rotation,
      scaleX: restPose.scaleX * delta.scaleX,
      scaleY: restPose.scaleY * delta.scaleY,
      opacity: restPose.opacity * delta.opacity,
    };
  }

  return local;
}

function resolveBones(
  profile: BodyRigProfile,
  localTransforms: Readonly<Record<BoneName, Transform2D>>,
): Record<BoneName, ResolvedBonePose> {
  const bones = {} as Record<BoneName, ResolvedBonePose>;

  for (const definition of BONE_DEFINITIONS) {
    const local = localTransforms[definition.name];
    const localMatrix = transformToMatrix(local);
    const world = definition.parent
      ? multiplyMatrix2D(bones[definition.parent].world, localMatrix)
      : localMatrix;
    const restPose = profile.bones[definition.name];

    bones[definition.name] = {
      name: definition.name,
      parent: definition.parent,
      local,
      world,
      length: restPose.length,
      thickness: restPose.thickness,
    };
  }

  return bones;
}

function matrixRotation(matrix: Matrix2D): number {
  return Math.atan2(matrix.b, matrix.a) * 180 / Math.PI;
}

function resolveAnchors(
  profile: BodyRigProfile,
  bones: Readonly<Record<BoneName, ResolvedBonePose>>,
): Record<AnchorName, ResolvedAnchorPose> {
  const anchors = {} as Record<AnchorName, ResolvedAnchorPose>;

  for (const definition of ANCHOR_DEFINITIONS) {
    const anchorProfile = profile.anchors[definition.name];
    if (anchorProfile.bone !== definition.bone) {
      throw new Error(
        `Anchor ${definition.name} must remain attached to ${definition.bone}.`,
      );
    }

    const localMatrix = transformToMatrix({
      x: anchorProfile.x,
      y: anchorProfile.y,
      rotation: anchorProfile.rotation,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
    });
    const world = multiplyMatrix2D(bones[definition.bone].world, localMatrix);

    anchors[definition.name] = {
      name: definition.name,
      bone: definition.bone,
      x: world.tx,
      y: world.ty,
      rotation: matrixRotation(world),
      world,
    };
  }

  return anchors;
}

function resolveAnimationSample(
  profile: BodyRigProfile,
  sample: AnimationSample,
): RigPose {
  if (profile.skeletonVersion !== SKELETON_VERSION) {
    throw new Error(
      `Body stage ${profile.bodyStage} uses ${profile.skeletonVersion}; expected ${SKELETON_VERSION}.`,
    );
  }

  const localTransforms = composeRestPose(profile, sample);
  const bones = resolveBones(profile, localTransforms);

  return {
    bodyStage: profile.bodyStage,
    animationName: sample.animationName,
    progress: sample.progress,
    bones,
    anchors: resolveAnchors(profile, bones),
    drawOrder: sample.drawOrder,
  };
}

export function resolveRestPose(profile: BodyRigProfile): RigPose {
  const bones = {} as Record<BoneName, Transform2D>;
  for (const boneName of BONE_NAMES) bones[boneName] = IDENTITY_TRANSFORM;

  return resolveAnimationSample(profile, {
    animationName: 'idle',
    progress: 0,
    bones,
    drawOrder: DEFAULT_DRAW_ORDER,
  });
}

export function resolveRigPose(
  profile: BodyRigProfile,
  animation: CharacterAnimationName | AnimationClip,
  progress: number,
): RigPose {
  return resolveAnimationSample(profile, sampleAnimation(animation, progress));
}

export interface SampleRigPoseOptions {
  bodyStage: BodyStage;
  animationName: CharacterAnimationName;
  progress: number;
}

export function sampleRigPose(options: SampleRigPoseOptions): RigPose {
  return resolveRigPose(
    getBodyRigProfile(options.bodyStage),
    options.animationName,
    options.progress,
  );
}

export interface SampleRigPoseAtTimeOptions {
  bodyStage: BodyStage;
  animationName: CharacterAnimationName;
  elapsedMs: number;
}

export function getAnimationProgress(
  animation: CharacterAnimationName | AnimationClip,
  elapsedMs: number,
): number {
  const clip = animationClip(animation);
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0 || clip.durationMs <= 0) return 0;
  if (!clip.loop) return clamp01(elapsedMs / clip.durationMs);
  return ((elapsedMs % clip.durationMs) + clip.durationMs) % clip.durationMs / clip.durationMs;
}

export function sampleRigPoseAtTime(options: SampleRigPoseAtTimeOptions): RigPose {
  const clip = getAnimationClip(options.animationName);
  return resolveRigPose(
    getBodyRigProfile(options.bodyStage),
    clip,
    getAnimationProgress(clip, options.elapsedMs),
  );
}

export function interpolateRigPoses(
  from: RigPose,
  to: RigPose,
  amount: number,
): RigPose {
  const safeAmount = clamp01(amount);
  const bones = {} as Record<BoneName, ResolvedBonePose>;

  for (const definition of BONE_DEFINITIONS) {
    const fromBone = from.bones[definition.name];
    const toBone = to.bones[definition.name];
    bones[definition.name] = {
      name: definition.name,
      parent: definition.parent,
      local: interpolateTransform(fromBone.local, toBone.local, safeAmount),
      world: interpolateMatrix2D(fromBone.world, toBone.world, safeAmount),
      length: lerp(fromBone.length, toBone.length, safeAmount),
      thickness: lerp(fromBone.thickness, toBone.thickness, safeAmount),
    };
  }

  const anchors = {} as Record<AnchorName, ResolvedAnchorPose>;
  for (const definition of ANCHOR_DEFINITIONS) {
    const fromAnchor = from.anchors[definition.name];
    const toAnchor = to.anchors[definition.name];
    const world = interpolateMatrix2D(fromAnchor.world, toAnchor.world, safeAmount);
    anchors[definition.name] = {
      name: definition.name,
      bone: definition.bone,
      x: world.tx,
      y: world.ty,
      rotation: interpolateAngle(fromAnchor.rotation, toAnchor.rotation, safeAmount),
      world,
    };
  }

  return {
    bodyStage: safeAmount < 0.5 ? from.bodyStage : to.bodyStage,
    animationName: safeAmount < 0.5 ? from.animationName : to.animationName,
    progress: lerp(from.progress, to.progress, safeAmount),
    bones,
    anchors,
    drawOrder: safeAmount < 0.5 ? from.drawOrder : to.drawOrder,
  };
}
