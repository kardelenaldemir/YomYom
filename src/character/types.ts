import type { BodyStage as DomainBodyStage } from '@/domain/models';

export type BodyStage = DomainBodyStage;

export const BODY_STAGES = [
  -7, -6, -5, -4, -3, -2, -1,
  0,
  1, 2, 3, 4, 5, 6, 7,
] as const satisfies readonly BodyStage[];

export type BoneName =
  | 'root'
  | 'pelvis'
  | 'torso'
  | 'chest'
  | 'neck'
  | 'head'
  | 'upperArmLeft'
  | 'lowerArmLeft'
  | 'handLeft'
  | 'upperArmRight'
  | 'lowerArmRight'
  | 'handRight'
  | 'upperLegLeft'
  | 'lowerLegLeft'
  | 'footLeft'
  | 'upperLegRight'
  | 'lowerLegRight'
  | 'footRight'
  | 'tail';

export type RigSlotName =
  | 'backEffect'
  | 'backAccessory'
  | 'tailAccessory'
  | 'bodyBase'
  | 'shoesBack'
  | 'bottomBack'
  | 'topBack'
  | 'fullBodyBack'
  | 'leftArmBack'
  | 'rightArmBack'
  | 'bottomFront'
  | 'shoesFront'
  | 'topFront'
  | 'fullBodyFront'
  | 'leftHandAccessory'
  | 'rightHandAccessory'
  | 'neckAccessory'
  | 'hairBack'
  | 'face'
  | 'faceAccessory'
  | 'glasses'
  | 'hairFront'
  | 'headwear'
  | 'frontAccessory'
  | 'frontEffect';

/** Short alias for consumers that do not otherwise use equipment slots. */
export type SlotName = RigSlotName;

export type AnchorName =
  | 'headTopAnchor'
  | 'foreheadAnchor'
  | 'eyeCenterAnchor'
  | 'neckAnchor'
  | 'chestAnchor'
  | 'backAnchor'
  | 'leftWristAnchor'
  | 'rightWristAnchor'
  | 'leftHandAnchor'
  | 'rightHandAnchor'
  | 'waistAnchor'
  | 'leftFootAnchor'
  | 'rightFootAnchor'
  | 'tailAnchor';

export type BodyRegion =
  | 'head'
  | 'face'
  | 'neck'
  | 'torso'
  | 'pelvis'
  | 'upperArmLeft'
  | 'upperArmRight'
  | 'lowerArmLeft'
  | 'lowerArmRight'
  | 'handLeft'
  | 'handRight'
  | 'upperLegLeft'
  | 'upperLegRight'
  | 'lowerLegLeft'
  | 'lowerLegRight'
  | 'footLeft'
  | 'footRight'
  | 'feet'
  | 'hairTop'
  | 'hairBack'
  | 'tail';

export type CharacterAnimationName =
  | 'idle'
  | 'walking'
  | 'running'
  | 'jumping'
  | 'celebrating'
  | 'dancing'
  | 'sleeping'
  | 'eatingBroccoli'
  | 'transforming'
  | 'waving'
  | 'surprised'
  | 'tired'
  | 'wakingUp'
  | 'happy';

export type AnimationName = CharacterAnimationName;

export interface Point2D {
  x: number;
  y: number;
}

export interface Rect2D extends Point2D {
  width: number;
  height: number;
}

/**
 * A local, pivot-relative 2D transform. Rotation is expressed in degrees.
 * Scale and opacity are multiplicative; the remaining values are additive.
 */
export interface Transform2D extends Point2D {
  rotation: number;
  scaleX: number;
  scaleY: number;
  opacity: number;
}

export type Transform2DDelta = Partial<Transform2D>;

export interface Matrix2D {
  a: number;
  b: number;
  c: number;
  d: number;
  tx: number;
  ty: number;
}

export interface BoneDefinition {
  name: BoneName;
  parent: BoneName | null;
}

export interface RigSlotDefinition {
  name: RigSlotName;
  defaultBone: BoneName;
  allowedBones: readonly BoneName[];
  defaultOrder: number;
}

export interface AnchorDefinition {
  name: AnchorName;
  bone: BoneName;
}

export interface BodyRegionDefinition {
  name: BodyRegion;
  bones: readonly BoneName[];
}

export interface CharacterSkeletonContract {
  version: string;
  bones: readonly BoneDefinition[];
  slots: readonly RigSlotDefinition[];
  anchors: readonly AnchorDefinition[];
  bodyRegions: readonly BodyRegionDefinition[];
  defaultDrawOrder: readonly RigSlotName[];
}

export interface BoneRestPose extends Transform2D {
  /** Visual length along the bone's local positive Y axis. */
  length: number;
  /** Suggested visual thickness perpendicular to the bone. */
  thickness: number;
}

export interface AnchorProfile extends Point2D {
  bone: BoneName;
  rotation: number;
}

export interface BodyRegionProfile {
  region: BodyRegion;
  bone: BoneName;
  bounds: Rect2D;
}

export interface BodyShapeProfile {
  torsoWidth: number;
  torsoHeight: number;
  chestWidth: number;
  hipWidth: number;
  headWidth: number;
  headHeight: number;
  upperArmLength: number;
  lowerArmLength: number;
  armThickness: number;
  upperLegLength: number;
  lowerLegLength: number;
  legThickness: number;
  footLength: number;
  tailLength: number;
}

export interface BodyRigProfile {
  bodyStage: BodyStage;
  skeletonVersion: string;
  canvasWidth: number;
  canvasHeight: number;
  shape: BodyShapeProfile;
  bones: Readonly<Record<BoneName, BoneRestPose>>;
  anchors: Readonly<Record<AnchorName, AnchorProfile>>;
  regions: Readonly<Record<BodyRegion, BodyRegionProfile>>;
}

export interface AnimationKeyframe {
  /** Normalized clip position in the inclusive range 0...1. */
  progress: number;
  /** Bone-local deltas relative to a body profile's rest pose. */
  bones: Readonly<Partial<Record<BoneName, Transform2DDelta>>>;
}

export interface AnimationDrawOrderKeyframe {
  progress: number;
  slotOrder: readonly RigSlotName[];
}

export interface AnimationClip {
  name: CharacterAnimationName;
  durationMs: number;
  loop: boolean;
  keyframes: readonly AnimationKeyframe[];
  drawOrderKeyframes?: readonly AnimationDrawOrderKeyframe[];
}

export interface AnimationSample {
  animationName: CharacterAnimationName;
  progress: number;
  bones: Readonly<Record<BoneName, Transform2D>>;
  drawOrder: readonly RigSlotName[];
}

export interface ResolvedBonePose {
  name: BoneName;
  parent: BoneName | null;
  local: Transform2D;
  world: Matrix2D;
  length: number;
  thickness: number;
}

export interface ResolvedAnchorPose extends Point2D {
  name: AnchorName;
  bone: BoneName;
  rotation: number;
  world: Matrix2D;
}

export interface RigPose {
  bodyStage: BodyStage;
  animationName: CharacterAnimationName;
  progress: number;
  bones: Readonly<Record<BoneName, ResolvedBonePose>>;
  anchors: Readonly<Record<AnchorName, ResolvedAnchorPose>>;
  drawOrder: readonly RigSlotName[];
}
