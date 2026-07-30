import type {
  AnchorDefinition,
  AnchorName,
  BodyRegion,
  BodyRegionDefinition,
  BoneDefinition,
  BoneName,
  CharacterSkeletonContract,
  RigSlotDefinition,
  RigSlotName,
} from './types';

export const SKELETON_VERSION = 'yomyom-rig-v1';

export const BONE_DEFINITIONS = [
  { name: 'root', parent: null },
  { name: 'pelvis', parent: 'root' },
  { name: 'torso', parent: 'pelvis' },
  { name: 'chest', parent: 'torso' },
  { name: 'neck', parent: 'chest' },
  { name: 'head', parent: 'neck' },
  { name: 'upperArmLeft', parent: 'chest' },
  { name: 'lowerArmLeft', parent: 'upperArmLeft' },
  { name: 'handLeft', parent: 'lowerArmLeft' },
  { name: 'upperArmRight', parent: 'chest' },
  { name: 'lowerArmRight', parent: 'upperArmRight' },
  { name: 'handRight', parent: 'lowerArmRight' },
  { name: 'upperLegLeft', parent: 'pelvis' },
  { name: 'lowerLegLeft', parent: 'upperLegLeft' },
  { name: 'footLeft', parent: 'lowerLegLeft' },
  { name: 'upperLegRight', parent: 'pelvis' },
  { name: 'lowerLegRight', parent: 'upperLegRight' },
  { name: 'footRight', parent: 'lowerLegRight' },
  { name: 'tail', parent: 'pelvis' },
] as const satisfies readonly BoneDefinition[];

export const BONE_NAMES = BONE_DEFINITIONS.map(
  (definition) => definition.name,
) as readonly BoneName[];

const SLOT_SPECS = [
  { name: 'backEffect', defaultBone: 'root', allowedBones: ['root', 'chest'] },
  { name: 'backAccessory', defaultBone: 'chest', allowedBones: ['torso', 'chest'] },
  { name: 'tailAccessory', defaultBone: 'tail', allowedBones: ['pelvis', 'tail'] },
  { name: 'bodyBase', defaultBone: 'torso', allowedBones: BONE_NAMES },
  { name: 'shoesBack', defaultBone: 'footLeft', allowedBones: ['footLeft', 'footRight'] },
  { name: 'bottomBack', defaultBone: 'pelvis', allowedBones: ['pelvis', 'upperLegLeft', 'upperLegRight', 'lowerLegLeft', 'lowerLegRight'] },
  { name: 'topBack', defaultBone: 'torso', allowedBones: ['torso', 'chest', 'upperArmLeft', 'upperArmRight', 'lowerArmLeft', 'lowerArmRight'] },
  { name: 'fullBodyBack', defaultBone: 'torso', allowedBones: BONE_NAMES },
  { name: 'leftArmBack', defaultBone: 'upperArmLeft', allowedBones: ['upperArmLeft', 'lowerArmLeft', 'handLeft'] },
  { name: 'rightArmBack', defaultBone: 'upperArmRight', allowedBones: ['upperArmRight', 'lowerArmRight', 'handRight'] },
  { name: 'bottomFront', defaultBone: 'pelvis', allowedBones: ['pelvis', 'upperLegLeft', 'upperLegRight', 'lowerLegLeft', 'lowerLegRight'] },
  { name: 'shoesFront', defaultBone: 'footLeft', allowedBones: ['footLeft', 'footRight'] },
  { name: 'topFront', defaultBone: 'torso', allowedBones: ['torso', 'chest', 'upperArmLeft', 'upperArmRight', 'lowerArmLeft', 'lowerArmRight'] },
  { name: 'fullBodyFront', defaultBone: 'torso', allowedBones: BONE_NAMES },
  { name: 'leftHandAccessory', defaultBone: 'handLeft', allowedBones: ['lowerArmLeft', 'handLeft'] },
  { name: 'rightHandAccessory', defaultBone: 'handRight', allowedBones: ['lowerArmRight', 'handRight'] },
  { name: 'neckAccessory', defaultBone: 'neck', allowedBones: ['chest', 'neck'] },
  { name: 'hairBack', defaultBone: 'head', allowedBones: ['neck', 'head'] },
  { name: 'face', defaultBone: 'head', allowedBones: ['head'] },
  { name: 'faceAccessory', defaultBone: 'head', allowedBones: ['head'] },
  { name: 'glasses', defaultBone: 'head', allowedBones: ['head'] },
  { name: 'hairFront', defaultBone: 'head', allowedBones: ['head'] },
  { name: 'headwear', defaultBone: 'head', allowedBones: ['head'] },
  { name: 'frontAccessory', defaultBone: 'chest', allowedBones: BONE_NAMES },
  { name: 'frontEffect', defaultBone: 'root', allowedBones: ['root', 'chest', 'head'] },
] as const satisfies readonly Omit<RigSlotDefinition, 'defaultOrder'>[];

export const SLOT_DEFINITIONS: readonly RigSlotDefinition[] = SLOT_SPECS.map(
  (slot, defaultOrder) => ({ ...slot, defaultOrder }),
);

export const DEFAULT_DRAW_ORDER = SLOT_SPECS.map(
  (slot) => slot.name,
) as readonly RigSlotName[];

export const SLOT_NAMES = DEFAULT_DRAW_ORDER;

export const ANCHOR_DEFINITIONS = [
  { name: 'headTopAnchor', bone: 'head' },
  { name: 'foreheadAnchor', bone: 'head' },
  { name: 'eyeCenterAnchor', bone: 'head' },
  { name: 'neckAnchor', bone: 'neck' },
  { name: 'chestAnchor', bone: 'chest' },
  { name: 'backAnchor', bone: 'chest' },
  { name: 'leftWristAnchor', bone: 'lowerArmLeft' },
  { name: 'rightWristAnchor', bone: 'lowerArmRight' },
  { name: 'leftHandAnchor', bone: 'handLeft' },
  { name: 'rightHandAnchor', bone: 'handRight' },
  { name: 'waistAnchor', bone: 'pelvis' },
  { name: 'leftFootAnchor', bone: 'footLeft' },
  { name: 'rightFootAnchor', bone: 'footRight' },
  { name: 'tailAnchor', bone: 'tail' },
] as const satisfies readonly AnchorDefinition[];

export const ANCHOR_NAMES = ANCHOR_DEFINITIONS.map(
  (definition) => definition.name,
) as readonly AnchorName[];

export const BODY_REGION_DEFINITIONS = [
  { name: 'head', bones: ['head'] },
  { name: 'face', bones: ['head'] },
  { name: 'neck', bones: ['neck'] },
  { name: 'torso', bones: ['torso', 'chest'] },
  { name: 'pelvis', bones: ['pelvis'] },
  { name: 'upperArmLeft', bones: ['upperArmLeft'] },
  { name: 'upperArmRight', bones: ['upperArmRight'] },
  { name: 'lowerArmLeft', bones: ['lowerArmLeft'] },
  { name: 'lowerArmRight', bones: ['lowerArmRight'] },
  { name: 'handLeft', bones: ['handLeft'] },
  { name: 'handRight', bones: ['handRight'] },
  { name: 'upperLegLeft', bones: ['upperLegLeft'] },
  { name: 'upperLegRight', bones: ['upperLegRight'] },
  { name: 'lowerLegLeft', bones: ['lowerLegLeft'] },
  { name: 'lowerLegRight', bones: ['lowerLegRight'] },
  { name: 'footLeft', bones: ['footLeft'] },
  { name: 'footRight', bones: ['footRight'] },
  { name: 'feet', bones: ['footLeft', 'footRight'] },
  { name: 'hairTop', bones: ['head'] },
  { name: 'hairBack', bones: ['head', 'neck'] },
  { name: 'tail', bones: ['tail'] },
] as const satisfies readonly BodyRegionDefinition[];

export const BODY_REGION_NAMES = BODY_REGION_DEFINITIONS.map(
  (definition) => definition.name,
) as readonly BodyRegion[];

export const CHARACTER_SKELETON: CharacterSkeletonContract = {
  version: SKELETON_VERSION,
  bones: BONE_DEFINITIONS,
  slots: SLOT_DEFINITIONS,
  anchors: ANCHOR_DEFINITIONS,
  bodyRegions: BODY_REGION_DEFINITIONS,
  defaultDrawOrder: DEFAULT_DRAW_ORDER,
};

export function getBoneDefinition(name: BoneName): BoneDefinition {
  const definition = BONE_DEFINITIONS.find((candidate) => candidate.name === name);
  if (!definition) throw new Error(`Unknown rig bone: ${name}`);
  return definition;
}

export function getSlotDefinition(name: RigSlotName): RigSlotDefinition {
  const definition = SLOT_DEFINITIONS.find((candidate) => candidate.name === name);
  if (!definition) throw new Error(`Unknown rig slot: ${name}`);
  return definition;
}

export function getAnchorDefinition(name: AnchorName): AnchorDefinition {
  const definition = ANCHOR_DEFINITIONS.find((candidate) => candidate.name === name);
  if (!definition) throw new Error(`Unknown rig anchor: ${name}`);
  return definition;
}

export function getBodyRegionDefinition(name: BodyRegion): BodyRegionDefinition {
  const definition = BODY_REGION_DEFINITIONS.find((candidate) => candidate.name === name);
  if (!definition) throw new Error(`Unknown body region: ${name}`);
  return definition;
}
