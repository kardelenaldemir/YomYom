import type { EquipmentCategory } from '../domain/models';

import type {
  AnchorName,
  BodyRegion,
  BodyStage,
  BoneName,
  CharacterAnimationName,
  RigSlotName,
  Transform2D,
  Transform2DDelta,
} from './types';

/**
 * The catalog contract is deliberately renderer-neutral. A Rive/Spine adapter
 * may consume the same rig data as the code-native fallback without changing
 * inventory or persisted equipment ids.
 */
export type ClothingRendererType =
  | 'rive'
  | 'spine'
  | 'sprite'
  | 'layeredImage';

export type ClothingAssetKind =
  | 'texture'
  | 'occlusionMask'
  | 'spriteSheet'
  | 'riveFile'
  | 'spineAtlas'
  | 'spineSkeleton'
  | 'proceduralTexture';

export interface ClothingAssetDescriptor {
  id: string;
  kind: ClothingAssetKind;
  uri: string;
  width?: number;
  height?: number;
  checksum?: string;
}

export type ClothingAssetRegistry = Readonly<
  Record<string, ClothingAssetDescriptor>
>;

export interface MeshBoneWeight {
  boneName: BoneName;
  weight: number;
}

export interface ClothingMeshVertex {
  x: number;
  y: number;
  u: number;
  v: number;
  weights: readonly MeshBoneWeight[];
}

/** Triangle indices address `vertices`; clockwise/counter-clockwise is adapter-specific. */
export interface ClothingMesh {
  id: string;
  coordinateSpaceId: string;
  vertices: readonly ClothingMeshVertex[];
  triangleIndices: readonly number[];
}

export interface ClothingAttachment {
  /** Stable semantic id reused across all fifteen body profiles. */
  id: string;
  slotName: RigSlotName;
  boneName: BoneName;
  anchorName?: AnchorName;
  meshId: string;
  textureId: string;
  defaultTransform: Transform2D;
  layerOrder: number;
  occlusionMaskId?: string;
}

export interface ClothingBodyProfile {
  bodyStage: BodyStage;
  skeletonVersion: string;
  coordinateSpaceId: string;
  skinId: string;
  attachments: readonly ClothingAttachment[];
  meshes: readonly ClothingMesh[];
}

export interface ClothingAnimationAdjustment {
  animationName: CharacterAnimationName;
  /** Omit to apply the small correction to every body stage. */
  bodyStage?: BodyStage;
  attachmentId: string;
  transform?: Transform2DDelta;
  meshOverrideId?: string;
  textureOverrideId?: string;
  layerOrderOverride?: number;
}

export interface AnimationDrawOrderRule {
  animationName: CharacterAnimationName;
  /** Normalized timeline position in the inclusive range 0...1. */
  timelinePosition: number;
  slotOrder: readonly RigSlotName[];
}

export interface ClothingOcclusionRules {
  hideBodyRegions?: readonly BodyRegion[];
  hideEquipmentSlots?: readonly EquipmentCategory[];
  revealBodyRegions?: readonly BodyRegion[];
  maskIds?: readonly string[];
}

export interface ClothingEquipmentRules {
  incompatibleItemIds?: readonly string[];
  allowedWithHeadwear?: boolean;
  allowedWithGlasses?: boolean;
}

export interface ClothingDesignMetadata {
  /** Unique catalog-level design key; never inferred from color alone. */
  designId: string;
  silhouette: string;
  construction: readonly string[];
  palette: Readonly<{
    primary: string;
    secondary: string;
    accent: string;
  }>;
}

export interface ClothingVisualReview {
  visualTestsPassed: boolean;
  reviewedBodyStages: readonly BodyStage[];
  reviewedAnimations: readonly CharacterAnimationName[];
}

export interface ClothingManifest {
  manifestVersion: 1;
  itemId: string;
  equipmentSlot: EquipmentCategory;
  rendererType: ClothingRendererType;
  requiredSkeletonVersion: string;
  requiredSlotNames: readonly RigSlotName[];
  requiredBoneNames: readonly BoneName[];
  requiredAnchorNames: readonly AnchorName[];
  supportedBodyStages: readonly BodyStage[];
  supportedAnimations: readonly CharacterAnimationName[];
  bodyProfiles: readonly ClothingBodyProfile[];
  animationAdjustments?: readonly ClothingAnimationAdjustment[];
  drawOrderRules?: readonly AnimationDrawOrderRule[];
  occlusionRules?: ClothingOcclusionRules;
  equipmentRules?: ClothingEquipmentRules;
  requiredAssetIds: readonly string[];
  design: ClothingDesignMetadata;
  visualReview: ClothingVisualReview;
  /** A curator opt-in. Validation is still authoritative for publication. */
  productionCandidate: boolean;
}

export function resolveExactBodyProfile(
  manifest: ClothingManifest,
  bodyStage: BodyStage,
): ClothingBodyProfile | undefined {
  return manifest.bodyProfiles.find(
    (profile) => profile.bodyStage === bodyStage,
  );
}

export function requireExactBodyProfile(
  manifest: ClothingManifest,
  bodyStage: BodyStage,
): ClothingBodyProfile {
  const profile = resolveExactBodyProfile(manifest, bodyStage);
  if (!profile) {
    throw new Error(
      `${manifest.itemId}: exact bodyStage ${bodyStage} clothing profile is missing`,
    );
  }
  return profile;
}

export function getProfileAttachment(
  profile: ClothingBodyProfile,
  attachmentId: string,
): ClothingAttachment | undefined {
  return profile.attachments.find(
    (attachment) => attachment.id === attachmentId,
  );
}

export function getProfileMesh(
  profile: ClothingBodyProfile,
  meshId: string,
): ClothingMesh | undefined {
  return profile.meshes.find((mesh) => mesh.id === meshId);
}
