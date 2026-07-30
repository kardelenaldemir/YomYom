import { SKELETON_VERSION } from './skeleton';
import type {
  AnchorName,
  AnchorProfile,
  BodyRegion,
  BodyRegionProfile,
  BodyRigProfile,
  BodyShapeProfile,
  BodyStage,
  BoneName,
  BoneRestPose,
} from './types';

const CANVAS_WIDTH = 240;
const CANVAS_HEIGHT = 240;
const ROOT_Y = 218;

interface MeasuredBodyShape extends BodyShapeProfile {
  bodyStage: BodyStage;
}

/**
 * These are fifteen authored fitting measurements, not a scale applied to one
 * silhouette. Width, height and limb proportions can therefore evolve
 * independently while every profile keeps the same semantic skeleton.
 */
const MEASURED_BODY_SHAPES = [
  { bodyStage: -7, torsoWidth: 154, torsoHeight: 86, chestWidth: 138, hipWidth: 142, headWidth: 86, headHeight: 64, upperArmLength: 30, lowerArmLength: 27, armThickness: 22, upperLegLength: 26, lowerLegLength: 24, legThickness: 22, footLength: 29, tailLength: 34 },
  { bodyStage: -6, torsoWidth: 150, torsoHeight: 88, chestWidth: 135, hipWidth: 138, headWidth: 86, headHeight: 64, upperArmLength: 31, lowerArmLength: 27, armThickness: 21, upperLegLength: 27, lowerLegLength: 24, legThickness: 21, footLength: 29, tailLength: 34 },
  { bodyStage: -5, torsoWidth: 146, torsoHeight: 90, chestWidth: 132, hipWidth: 134, headWidth: 85, headHeight: 63, upperArmLength: 31, lowerArmLength: 28, armThickness: 21, upperLegLength: 27, lowerLegLength: 25, legThickness: 21, footLength: 29, tailLength: 35 },
  { bodyStage: -4, torsoWidth: 142, torsoHeight: 92, chestWidth: 129, hipWidth: 130, headWidth: 85, headHeight: 63, upperArmLength: 32, lowerArmLength: 28, armThickness: 20, upperLegLength: 28, lowerLegLength: 25, legThickness: 20, footLength: 30, tailLength: 35 },
  { bodyStage: -3, torsoWidth: 138, torsoHeight: 94, chestWidth: 126, hipWidth: 126, headWidth: 84, headHeight: 62, upperArmLength: 32, lowerArmLength: 29, armThickness: 20, upperLegLength: 28, lowerLegLength: 26, legThickness: 20, footLength: 30, tailLength: 36 },
  { bodyStage: -2, torsoWidth: 134, torsoHeight: 96, chestWidth: 123, hipWidth: 122, headWidth: 84, headHeight: 62, upperArmLength: 33, lowerArmLength: 29, armThickness: 19, upperLegLength: 29, lowerLegLength: 26, legThickness: 19, footLength: 30, tailLength: 36 },
  { bodyStage: -1, torsoWidth: 130, torsoHeight: 98, chestWidth: 120, hipWidth: 118, headWidth: 83, headHeight: 62, upperArmLength: 33, lowerArmLength: 30, armThickness: 19, upperLegLength: 29, lowerLegLength: 27, legThickness: 19, footLength: 31, tailLength: 37 },
  { bodyStage: 0, torsoWidth: 126, torsoHeight: 100, chestWidth: 117, hipWidth: 114, headWidth: 83, headHeight: 61, upperArmLength: 34, lowerArmLength: 30, armThickness: 18, upperLegLength: 30, lowerLegLength: 27, legThickness: 18, footLength: 31, tailLength: 38 },
  { bodyStage: 1, torsoWidth: 122, torsoHeight: 102, chestWidth: 114, hipWidth: 110, headWidth: 82, headHeight: 61, upperArmLength: 35, lowerArmLength: 31, armThickness: 18, upperLegLength: 30, lowerLegLength: 28, legThickness: 18, footLength: 31, tailLength: 38 },
  { bodyStage: 2, torsoWidth: 118, torsoHeight: 104, chestWidth: 111, hipWidth: 106, headWidth: 82, headHeight: 60, upperArmLength: 35, lowerArmLength: 31, armThickness: 17, upperLegLength: 31, lowerLegLength: 28, legThickness: 17, footLength: 32, tailLength: 39 },
  { bodyStage: 3, torsoWidth: 113, torsoHeight: 105, chestWidth: 107, hipWidth: 101, headWidth: 81, headHeight: 60, upperArmLength: 36, lowerArmLength: 32, armThickness: 16, upperLegLength: 31, lowerLegLength: 29, legThickness: 17, footLength: 32, tailLength: 39 },
  { bodyStage: 4, torsoWidth: 108, torsoHeight: 106, chestWidth: 103, hipWidth: 96, headWidth: 80, headHeight: 60, upperArmLength: 37, lowerArmLength: 33, armThickness: 16, upperLegLength: 32, lowerLegLength: 30, legThickness: 16, footLength: 33, tailLength: 40 },
  { bodyStage: 5, torsoWidth: 103, torsoHeight: 108, chestWidth: 99, hipWidth: 92, headWidth: 80, headHeight: 59, upperArmLength: 37, lowerArmLength: 33, armThickness: 15, upperLegLength: 33, lowerLegLength: 30, legThickness: 15, footLength: 33, tailLength: 41 },
  { bodyStage: 6, torsoWidth: 98, torsoHeight: 109, chestWidth: 95, hipWidth: 88, headWidth: 79, headHeight: 59, upperArmLength: 38, lowerArmLength: 34, armThickness: 14, upperLegLength: 33, lowerLegLength: 31, legThickness: 15, footLength: 34, tailLength: 42 },
  { bodyStage: 7, torsoWidth: 94, torsoHeight: 110, chestWidth: 92, hipWidth: 84, headWidth: 78, headHeight: 58, upperArmLength: 39, lowerArmLength: 35, armThickness: 13, upperLegLength: 34, lowerLegLength: 32, legThickness: 14, footLength: 34, tailLength: 43 },
] as const satisfies readonly MeasuredBodyShape[];

function rest(
  x: number,
  y: number,
  length: number,
  thickness: number,
  rotation = 0,
): BoneRestPose {
  return {
    x,
    y,
    rotation,
    scaleX: 1,
    scaleY: 1,
    opacity: 1,
    length,
    thickness,
  };
}

function createBones(shape: MeasuredBodyShape): Record<BoneName, BoneRestPose> {
  const pelvisY = -(shape.upperLegLength + shape.lowerLegLength + 9);
  const handLength = Math.max(9, shape.armThickness * 0.62);
  const neckLength = Math.max(8, shape.headHeight * 0.15);
  const shoulderX = shape.chestWidth * 0.48;
  const legX = shape.hipWidth * 0.22;

  return {
    root: rest(CANVAS_WIDTH / 2, ROOT_Y, 0, 0),
    pelvis: rest(0, pelvisY, shape.hipWidth * 0.28, shape.hipWidth),
    torso: rest(0, 0, shape.torsoHeight, shape.torsoWidth),
    chest: rest(0, -shape.torsoHeight * 0.45, shape.torsoHeight * 0.42, shape.chestWidth),
    neck: rest(0, -shape.torsoHeight * 0.25, neckLength, shape.headWidth * 0.22),
    head: rest(0, -shape.headHeight * 0.2, shape.headHeight, shape.headWidth),
    upperArmLeft: rest(-shoulderX, 2, shape.upperArmLength, shape.armThickness, 10),
    lowerArmLeft: rest(0, shape.upperArmLength, shape.lowerArmLength, shape.armThickness * 0.9, -5),
    handLeft: rest(0, shape.lowerArmLength, handLength, shape.armThickness * 0.82),
    upperArmRight: rest(shoulderX, 2, shape.upperArmLength, shape.armThickness, -10),
    lowerArmRight: rest(0, shape.upperArmLength, shape.lowerArmLength, shape.armThickness * 0.9, 5),
    handRight: rest(0, shape.lowerArmLength, handLength, shape.armThickness * 0.82),
    upperLegLeft: rest(-legX, 0, shape.upperLegLength, shape.legThickness, 3),
    lowerLegLeft: rest(0, shape.upperLegLength, shape.lowerLegLength, shape.legThickness * 0.92, -3),
    footLeft: rest(0, shape.lowerLegLength, shape.footLength, shape.legThickness * 0.78, 82),
    upperLegRight: rest(legX, 0, shape.upperLegLength, shape.legThickness, -3),
    lowerLegRight: rest(0, shape.upperLegLength, shape.lowerLegLength, shape.legThickness * 0.92, 3),
    footRight: rest(0, shape.lowerLegLength, shape.footLength, shape.legThickness * 0.78, -82),
    tail: rest(shape.hipWidth * 0.42, -4, shape.tailLength, shape.legThickness * 0.75, -68),
  };
}

function anchor(
  bone: BoneName,
  x: number,
  y: number,
  rotation = 0,
): AnchorProfile {
  return { bone, x, y, rotation };
}

function createAnchors(shape: MeasuredBodyShape): Record<AnchorName, AnchorProfile> {
  const handLength = Math.max(9, shape.armThickness * 0.62);

  return {
    headTopAnchor: anchor('head', 0, -shape.headHeight * 0.52),
    foreheadAnchor: anchor('head', 0, -shape.headHeight * 0.25),
    eyeCenterAnchor: anchor('head', 0, -shape.headHeight * 0.06),
    neckAnchor: anchor('neck', 0, 0),
    chestAnchor: anchor('chest', 0, shape.torsoHeight * 0.12),
    backAnchor: anchor('chest', 0, shape.torsoHeight * 0.16, 180),
    leftWristAnchor: anchor('lowerArmLeft', 0, shape.lowerArmLength),
    rightWristAnchor: anchor('lowerArmRight', 0, shape.lowerArmLength),
    leftHandAnchor: anchor('handLeft', 0, handLength * 0.55),
    rightHandAnchor: anchor('handRight', 0, handLength * 0.55),
    waistAnchor: anchor('pelvis', 0, -2),
    leftFootAnchor: anchor('footLeft', 0, shape.footLength * 0.48),
    rightFootAnchor: anchor('footRight', 0, shape.footLength * 0.48),
    tailAnchor: anchor('tail', 0, shape.tailLength),
  };
}

function region(
  name: BodyRegion,
  bone: BoneName,
  x: number,
  y: number,
  width: number,
  height: number,
): BodyRegionProfile {
  return { region: name, bone, bounds: { x, y, width, height } };
}

function createRegions(shape: MeasuredBodyShape): Record<BodyRegion, BodyRegionProfile> {
  const armX = -shape.armThickness / 2;
  const legX = -shape.legThickness / 2;
  const handSize = Math.max(9, shape.armThickness * 0.8);
  const footThickness = shape.legThickness * 0.9;

  return {
    head: region('head', 'head', -shape.headWidth / 2, -shape.headHeight / 2, shape.headWidth, shape.headHeight),
    face: region('face', 'head', -shape.headWidth * 0.38, -shape.headHeight * 0.2, shape.headWidth * 0.76, shape.headHeight * 0.55),
    neck: region('neck', 'neck', -shape.headWidth * 0.11, -4, shape.headWidth * 0.22, 14),
    torso: region('torso', 'torso', -shape.torsoWidth / 2, -shape.torsoHeight * 0.78, shape.torsoWidth, shape.torsoHeight),
    pelvis: region('pelvis', 'pelvis', -shape.hipWidth / 2, -shape.torsoHeight * 0.16, shape.hipWidth, shape.torsoHeight * 0.32),
    upperArmLeft: region('upperArmLeft', 'upperArmLeft', armX, 0, shape.armThickness, shape.upperArmLength),
    upperArmRight: region('upperArmRight', 'upperArmRight', armX, 0, shape.armThickness, shape.upperArmLength),
    lowerArmLeft: region('lowerArmLeft', 'lowerArmLeft', armX * 0.9, 0, shape.armThickness * 0.9, shape.lowerArmLength),
    lowerArmRight: region('lowerArmRight', 'lowerArmRight', armX * 0.9, 0, shape.armThickness * 0.9, shape.lowerArmLength),
    handLeft: region('handLeft', 'handLeft', -handSize / 2, 0, handSize, handSize),
    handRight: region('handRight', 'handRight', -handSize / 2, 0, handSize, handSize),
    upperLegLeft: region('upperLegLeft', 'upperLegLeft', legX, 0, shape.legThickness, shape.upperLegLength),
    upperLegRight: region('upperLegRight', 'upperLegRight', legX, 0, shape.legThickness, shape.upperLegLength),
    lowerLegLeft: region('lowerLegLeft', 'lowerLegLeft', legX * 0.92, 0, shape.legThickness * 0.92, shape.lowerLegLength),
    lowerLegRight: region('lowerLegRight', 'lowerLegRight', legX * 0.92, 0, shape.legThickness * 0.92, shape.lowerLegLength),
    footLeft: region('footLeft', 'footLeft', -footThickness / 2, 0, footThickness, shape.footLength),
    footRight: region('footRight', 'footRight', -footThickness / 2, 0, footThickness, shape.footLength),
    feet: region('feet', 'pelvis', -shape.hipWidth * 0.48, shape.upperLegLength + shape.lowerLegLength - 7, shape.hipWidth * 0.96, footThickness + 14),
    hairTop: region('hairTop', 'head', -shape.headWidth * 0.52, -shape.headHeight * 0.62, shape.headWidth * 1.04, shape.headHeight * 0.36),
    hairBack: region('hairBack', 'head', -shape.headWidth * 0.56, -shape.headHeight * 0.45, shape.headWidth * 1.12, shape.headHeight * 0.98),
    tail: region('tail', 'tail', -shape.legThickness * 0.38, 0, shape.legThickness * 0.76, shape.tailLength),
  };
}

function createBodyRigProfile(measured: MeasuredBodyShape): BodyRigProfile {
  const {
    bodyStage,
    ...shape
  } = measured;

  return {
    bodyStage,
    skeletonVersion: SKELETON_VERSION,
    canvasWidth: CANVAS_WIDTH,
    canvasHeight: CANVAS_HEIGHT,
    shape,
    bones: createBones(measured),
    anchors: createAnchors(measured),
    regions: createRegions(measured),
  };
}

export const BODY_RIG_PROFILES = MEASURED_BODY_SHAPES.map(
  createBodyRigProfile,
) as readonly BodyRigProfile[];

export const BODY_RIG_PROFILE_BY_STAGE = Object.fromEntries(
  BODY_RIG_PROFILES.map((profile) => [profile.bodyStage, profile]),
) as Readonly<Record<BodyStage, BodyRigProfile>>;

export function getBodyRigProfile(bodyStage: BodyStage): BodyRigProfile {
  const profile = BODY_RIG_PROFILE_BY_STAGE[bodyStage];
  if (!profile) throw new Error(`Unknown body stage: ${bodyStage}`);
  return profile;
}
