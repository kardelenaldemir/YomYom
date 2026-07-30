import type { EquipmentCategory } from '../domain/models';

import { BODY_STAGES } from './types';
import type {
  BodyStage,
  CharacterAnimationName,
  CharacterSkeletonContract,
} from './types';
import type {
  ClothingAssetDescriptor,
  ClothingAssetRegistry,
  ClothingBodyProfile,
  ClothingManifest,
  ClothingMesh,
} from './clothing';

const EQUIPMENT_SLOTS = [
  'top',
  'bottom',
  'fullBody',
  'shoes',
  'headwear',
  'glasses',
  'faceAccessory',
  'handAccessory',
  'backAccessory',
  'tailAccessory',
] as const satisfies readonly EquipmentCategory[];

interface StructuralChecks {
  hasAllBodyStages: boolean;
  hasAllRequiredSlots: boolean;
  hasAllRequiredBones: boolean;
  hasAllRequiredAnchors: boolean;
  hasAllRequiredAnimations: boolean;
  hasValidSkeletonVersion: boolean;
  hasValidMeshWeights: boolean;
  hasValidMeshIndices: boolean;
  hasValidAssets: boolean;
  hasValidOcclusionRules: boolean;
  hasValidLayerOrder: boolean;
  hasConsistentAttachments: boolean;
  hasValidCoordinateSpace: boolean;
}

export interface ClothingValidationStatus extends StructuralChecks {
  itemId: string;
  isValid: boolean;
  isProductionReady: boolean;
  passedVisualTests: boolean;
  errors: string[];
  warnings: string[];
}

export interface ClothingValidationContext {
  skeleton: CharacterSkeletonContract;
  animationNames: readonly CharacterAnimationName[];
  assetRegistry: ClothingAssetRegistry;
  expectedBodyStages?: readonly BodyStage[];
  requiredAnimationNames?: readonly CharacterAnimationName[];
  allowedCoordinateSpaceIds?: readonly string[];
  meshWeightTolerance?: number;
}

type CheckName = keyof StructuralChecks;

function duplicateValues(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) duplicates.add(value);
    seen.add(value);
  }
  return [...duplicates];
}

function missingValues<T extends string | number>(
  expected: readonly T[],
  actual: readonly T[],
): T[] {
  const actualSet = new Set<T>(actual);
  return expected.filter((value) => !actualSet.has(value));
}

function isFiniteTransformValue(value: number): boolean {
  return Number.isFinite(value);
}

function validateRegisteredAsset(
  assetId: string,
  registry: ClothingAssetRegistry,
  expectedKind: 'texture' | 'mask' | 'any',
): string | null {
  const asset: ClothingAssetDescriptor | undefined = registry[assetId];
  if (!asset) return `asset "${assetId}" is not registered`;
  if (!asset.uri.trim()) return `asset "${assetId}" has an empty uri`;
  if (
    expectedKind === 'texture' &&
    asset.kind !== 'texture' &&
    asset.kind !== 'proceduralTexture'
  ) {
    return `asset "${assetId}" is ${asset.kind}, not a texture`;
  }
  if (expectedKind === 'mask' && asset.kind !== 'occlusionMask') {
    return `asset "${assetId}" is ${asset.kind}, not an occlusion mask`;
  }
  return null;
}

function meshErrorPrefix(
  manifest: ClothingManifest,
  profile: ClothingBodyProfile,
  mesh: ClothingMesh,
): string {
  return `${manifest.itemId}/bodyStage ${profile.bodyStage}/mesh ${mesh.id}`;
}

export function validateClothingManifest(
  manifest: ClothingManifest,
  context: ClothingValidationContext,
): ClothingValidationStatus {
  const checks: StructuralChecks = {
    hasAllBodyStages: true,
    hasAllRequiredSlots: true,
    hasAllRequiredBones: true,
    hasAllRequiredAnchors: true,
    hasAllRequiredAnimations: true,
    hasValidSkeletonVersion: true,
    hasValidMeshWeights: true,
    hasValidMeshIndices: true,
    hasValidAssets: true,
    hasValidOcclusionRules: true,
    hasValidLayerOrder: true,
    hasConsistentAttachments: true,
    hasValidCoordinateSpace: true,
  };
  const errors: string[] = [];
  const warnings: string[] = [];
  const fail = (check: CheckName, message: string) => {
    checks[check] = false;
    errors.push(message);
  };

  const expectedBodyStages = context.expectedBodyStages ?? BODY_STAGES;
  const requiredAnimations =
    context.requiredAnimationNames ?? context.animationNames;
  const boneNames = new Set(
    context.skeleton.bones.map((definition) => definition.name),
  );
  const slotByName = new Map(
    context.skeleton.slots.map((definition) => [definition.name, definition]),
  );
  const anchorNames = new Set(
    context.skeleton.anchors.map((definition) => definition.name),
  );
  const bodyRegions = new Set(
    context.skeleton.bodyRegions.map((definition) => definition.name),
  );
  const animationNames = new Set(context.animationNames);
  const equipmentSlots = new Set<EquipmentCategory>(EQUIPMENT_SLOTS);
  const requiredSlotSet = new Set(manifest.requiredSlotNames);
  const requiredBoneSet = new Set(manifest.requiredBoneNames);
  const requiredAnchorSet = new Set(manifest.requiredAnchorNames);
  const supportedAnimationSet = new Set(manifest.supportedAnimations);
  const weightTolerance = context.meshWeightTolerance ?? 0.001;

  if (manifest.requiredSkeletonVersion !== context.skeleton.version) {
    fail(
      'hasValidSkeletonVersion',
      `${manifest.itemId}: skeleton ${manifest.requiredSkeletonVersion} does not match ${context.skeleton.version}`,
    );
  }

  for (const duplicate of duplicateValues(manifest.requiredSlotNames)) {
    fail('hasAllRequiredSlots', `${manifest.itemId}: duplicate required slot ${duplicate}`);
  }
  for (const slotName of manifest.requiredSlotNames) {
    if (!slotByName.has(slotName)) {
      fail('hasAllRequiredSlots', `${manifest.itemId}: unknown required slot ${slotName}`);
    }
  }
  for (const duplicate of duplicateValues(manifest.requiredBoneNames)) {
    fail('hasAllRequiredBones', `${manifest.itemId}: duplicate required bone ${duplicate}`);
  }
  for (const boneName of manifest.requiredBoneNames) {
    if (!boneNames.has(boneName)) {
      fail('hasAllRequiredBones', `${manifest.itemId}: unknown required bone ${boneName}`);
    }
  }
  for (const duplicate of duplicateValues(manifest.requiredAnchorNames)) {
    fail('hasAllRequiredAnchors', `${manifest.itemId}: duplicate required anchor ${duplicate}`);
  }
  for (const anchorName of manifest.requiredAnchorNames) {
    if (!anchorNames.has(anchorName)) {
      fail('hasAllRequiredAnchors', `${manifest.itemId}: unknown required anchor ${anchorName}`);
    }
  }

  const supportedStageDuplicates = duplicateValues(
    manifest.supportedBodyStages.map(String),
  );
  const profileStageDuplicates = duplicateValues(
    manifest.bodyProfiles.map((profile) => String(profile.bodyStage)),
  );
  for (const stage of supportedStageDuplicates) {
    fail('hasAllBodyStages', `${manifest.itemId}: duplicate supported bodyStage ${stage}`);
  }
  for (const stage of profileStageDuplicates) {
    fail('hasAllBodyStages', `${manifest.itemId}: duplicate body profile ${stage}`);
  }
  for (const stage of missingValues(expectedBodyStages, manifest.supportedBodyStages)) {
    fail('hasAllBodyStages', `${manifest.itemId}: supported bodyStage ${stage} is missing`);
  }
  const profileStages = manifest.bodyProfiles.map((profile) => profile.bodyStage);
  for (const stage of missingValues(expectedBodyStages, profileStages)) {
    fail('hasAllBodyStages', `${manifest.itemId}: bodyStage ${stage} profile is missing`);
  }
  if (
    manifest.supportedBodyStages.length !== expectedBodyStages.length ||
    manifest.bodyProfiles.length !== expectedBodyStages.length
  ) {
    fail(
      'hasAllBodyStages',
      `${manifest.itemId}: expected exactly ${expectedBodyStages.length} body stages`,
    );
  }

  for (const duplicate of duplicateValues(manifest.supportedAnimations)) {
    fail(
      'hasAllRequiredAnimations',
      `${manifest.itemId}: duplicate supported animation ${duplicate}`,
    );
  }
  for (const animationName of manifest.supportedAnimations) {
    if (!animationNames.has(animationName)) {
      fail(
        'hasAllRequiredAnimations',
        `${manifest.itemId}: unknown animation ${animationName}`,
      );
    }
  }
  for (const animationName of missingValues(
    requiredAnimations,
    manifest.supportedAnimations,
  )) {
    fail(
      'hasAllRequiredAnimations',
      `${manifest.itemId}: required animation ${animationName} is missing`,
    );
  }

  const firstProfile = manifest.bodyProfiles[0];
  const expectedAttachmentSignature = firstProfile
    ? firstProfile.attachments
        .map(
          (attachment) =>
            `${attachment.id}:${attachment.slotName}:${attachment.boneName}:${attachment.anchorName ?? ''}`,
        )
        .sort()
    : [];

  for (const profile of manifest.bodyProfiles) {
    if (profile.skeletonVersion !== manifest.requiredSkeletonVersion) {
      fail(
        'hasValidSkeletonVersion',
        `${manifest.itemId}/bodyStage ${profile.bodyStage}: profile skeleton ${profile.skeletonVersion} does not match manifest`,
      );
    }
    if (
      context.allowedCoordinateSpaceIds &&
      !context.allowedCoordinateSpaceIds.includes(profile.coordinateSpaceId)
    ) {
      fail(
        'hasValidCoordinateSpace',
        `${manifest.itemId}/bodyStage ${profile.bodyStage}: unsupported coordinate space ${profile.coordinateSpaceId}`,
      );
    }

    const attachmentIds = profile.attachments.map((attachment) => attachment.id);
    for (const duplicate of duplicateValues(attachmentIds)) {
      fail(
        'hasConsistentAttachments',
        `${manifest.itemId}/bodyStage ${profile.bodyStage}: duplicate attachment ${duplicate}`,
      );
    }
    const attachmentSignature = profile.attachments
      .map(
        (attachment) =>
          `${attachment.id}:${attachment.slotName}:${attachment.boneName}:${attachment.anchorName ?? ''}`,
      )
      .sort();
    if (attachmentSignature.join('|') !== expectedAttachmentSignature.join('|')) {
      fail(
        'hasConsistentAttachments',
        `${manifest.itemId}/bodyStage ${profile.bodyStage}: attachment contract differs from the first profile`,
      );
    }

    const attachedSlots = new Set(profile.attachments.map((item) => item.slotName));
    for (const slotName of manifest.requiredSlotNames) {
      if (!attachedSlots.has(slotName)) {
        fail(
          'hasAllRequiredSlots',
          `${manifest.itemId}/bodyStage ${profile.bodyStage}: required slot ${slotName} has no attachment`,
        );
      }
    }

    const meshIds = profile.meshes.map((mesh) => mesh.id);
    for (const duplicate of duplicateValues(meshIds)) {
      fail(
        'hasValidMeshIndices',
        `${manifest.itemId}/bodyStage ${profile.bodyStage}: duplicate mesh ${duplicate}`,
      );
    }
    const meshById = new Map(profile.meshes.map((mesh) => [mesh.id, mesh]));

    for (const attachment of profile.attachments) {
      const prefix = `${manifest.itemId}/bodyStage ${profile.bodyStage}/attachment ${attachment.id}`;
      const slot = slotByName.get(attachment.slotName);
      if (!slot || !requiredSlotSet.has(attachment.slotName)) {
        fail('hasAllRequiredSlots', `${prefix}: slot ${attachment.slotName} is not declared`);
      }
      if (!boneNames.has(attachment.boneName) || !requiredBoneSet.has(attachment.boneName)) {
        fail('hasAllRequiredBones', `${prefix}: bone ${attachment.boneName} is not declared`);
      }
      if (slot && !slot.allowedBones.includes(attachment.boneName)) {
        fail(
          'hasAllRequiredBones',
          `${prefix}: bone ${attachment.boneName} is not allowed by slot ${attachment.slotName}`,
        );
      }
      if (
        attachment.anchorName &&
        (!anchorNames.has(attachment.anchorName) ||
          !requiredAnchorSet.has(attachment.anchorName))
      ) {
        fail(
          'hasAllRequiredAnchors',
          `${prefix}: anchor ${attachment.anchorName} is not declared`,
        );
      }
      if (!meshById.has(attachment.meshId)) {
        fail('hasValidMeshIndices', `${prefix}: mesh ${attachment.meshId} is missing`);
      }
      const textureError = validateRegisteredAsset(
        attachment.textureId,
        context.assetRegistry,
        'texture',
      );
      if (textureError) fail('hasValidAssets', `${prefix}: ${textureError}`);
      if (attachment.occlusionMaskId) {
        const maskError = validateRegisteredAsset(
          attachment.occlusionMaskId,
          context.assetRegistry,
          'mask',
        );
        if (maskError) fail('hasValidAssets', `${prefix}: ${maskError}`);
      }
      const transform = attachment.defaultTransform;
      if (
        ![
          transform.x,
          transform.y,
          transform.rotation,
          transform.scaleX,
          transform.scaleY,
          transform.opacity,
        ].every(isFiniteTransformValue) ||
        transform.scaleX <= 0 ||
        transform.scaleY <= 0 ||
        transform.opacity < 0 ||
        transform.opacity > 1
      ) {
        fail('hasValidCoordinateSpace', `${prefix}: invalid default transform`);
      }
      if (!Number.isInteger(attachment.layerOrder)) {
        fail('hasValidLayerOrder', `${prefix}: layerOrder must be an integer`);
      } else if (slot) {
        const minimum = slot.defaultOrder * 100;
        if (
          attachment.layerOrder < minimum ||
          attachment.layerOrder >= minimum + 100
        ) {
          fail(
            'hasValidLayerOrder',
            `${prefix}: layerOrder ${attachment.layerOrder} is outside slot band ${minimum}...${minimum + 99}`,
          );
        }
      }
    }

    for (const mesh of profile.meshes) {
      const prefix = meshErrorPrefix(manifest, profile, mesh);
      if (mesh.coordinateSpaceId !== profile.coordinateSpaceId) {
        fail('hasValidCoordinateSpace', `${prefix}: coordinate space does not match profile`);
      }
      if (mesh.vertices.length < 3) {
        fail('hasValidMeshIndices', `${prefix}: fewer than three vertices`);
      }
      if (
        mesh.triangleIndices.length === 0 ||
        mesh.triangleIndices.length % 3 !== 0
      ) {
        fail('hasValidMeshIndices', `${prefix}: triangle index count is invalid`);
      }
      for (const index of mesh.triangleIndices) {
        if (
          !Number.isInteger(index) ||
          index < 0 ||
          index >= mesh.vertices.length
        ) {
          fail('hasValidMeshIndices', `${prefix}: vertex index ${index} is out of range`);
        }
      }
      mesh.vertices.forEach((vertex, vertexIndex) => {
        if (![vertex.x, vertex.y, vertex.u, vertex.v].every(Number.isFinite)) {
          fail('hasValidMeshIndices', `${prefix}: vertex ${vertexIndex} is not finite`);
        }
        if (vertex.u < 0 || vertex.u > 1 || vertex.v < 0 || vertex.v > 1) {
          fail('hasValidMeshIndices', `${prefix}: vertex ${vertexIndex} UV is outside 0...1`);
        }
        if (vertex.weights.length === 0 || vertex.weights.length > 4) {
          fail(
            'hasValidMeshWeights',
            `${prefix}: vertex ${vertexIndex} must have one to four weights`,
          );
        }
        const weightBones = vertex.weights.map((weight) => weight.boneName);
        if (duplicateValues(weightBones).length > 0) {
          fail('hasValidMeshWeights', `${prefix}: vertex ${vertexIndex} repeats a bone weight`);
        }
        let totalWeight = 0;
        for (const weight of vertex.weights) {
          totalWeight += weight.weight;
          if (
            !boneNames.has(weight.boneName) ||
            !requiredBoneSet.has(weight.boneName) ||
            !Number.isFinite(weight.weight) ||
            weight.weight <= 0 ||
            weight.weight > 1
          ) {
            fail(
              'hasValidMeshWeights',
              `${prefix}: vertex ${vertexIndex} has invalid ${weight.boneName} weight`,
            );
          }
        }
        if (Math.abs(totalWeight - 1) > weightTolerance) {
          fail(
            'hasValidMeshWeights',
            `${prefix}: vertex ${vertexIndex} weights total ${totalWeight}`,
          );
        }
      });
    }
  }

  for (const assetId of manifest.requiredAssetIds) {
    const assetError = validateRegisteredAsset(
      assetId,
      context.assetRegistry,
      'any',
    );
    if (assetError) fail('hasValidAssets', `${manifest.itemId}: ${assetError}`);
  }

  const occlusion = manifest.occlusionRules;
  if (occlusion) {
    for (const region of [
      ...(occlusion.hideBodyRegions ?? []),
      ...(occlusion.revealBodyRegions ?? []),
    ]) {
      if (!bodyRegions.has(region)) {
        fail('hasValidOcclusionRules', `${manifest.itemId}: unknown body region ${region}`);
      }
    }
    const hiddenRegions = new Set(occlusion.hideBodyRegions ?? []);
    for (const region of occlusion.revealBodyRegions ?? []) {
      if (hiddenRegions.has(region)) {
        fail(
          'hasValidOcclusionRules',
          `${manifest.itemId}: body region ${region} is both hidden and revealed`,
        );
      }
    }
    for (const equipmentSlot of occlusion.hideEquipmentSlots ?? []) {
      if (!equipmentSlots.has(equipmentSlot)) {
        fail(
          'hasValidOcclusionRules',
          `${manifest.itemId}: unknown equipment slot ${equipmentSlot}`,
        );
      }
    }
    for (const maskId of occlusion.maskIds ?? []) {
      const maskError = validateRegisteredAsset(
        maskId,
        context.assetRegistry,
        'mask',
      );
      if (maskError) {
        fail('hasValidOcclusionRules', `${manifest.itemId}: ${maskError}`);
        fail('hasValidAssets', `${manifest.itemId}: ${maskError}`);
      }
    }
  }

  for (const adjustment of manifest.animationAdjustments ?? []) {
    if (!supportedAnimationSet.has(adjustment.animationName)) {
      fail(
        'hasAllRequiredAnimations',
        `${manifest.itemId}: adjustment uses unsupported animation ${adjustment.animationName}`,
      );
    }
    const profiles = adjustment.bodyStage === undefined
      ? manifest.bodyProfiles
      : manifest.bodyProfiles.filter(
          (profile) => profile.bodyStage === adjustment.bodyStage,
        );
    if (profiles.length === 0) {
      fail(
        'hasAllBodyStages',
        `${manifest.itemId}: adjustment bodyStage ${adjustment.bodyStage} is missing`,
      );
    }
    for (const profile of profiles) {
      const attachment = profile.attachments.find(
        (candidate) => candidate.id === adjustment.attachmentId,
      );
      if (!attachment) {
        fail(
          'hasConsistentAttachments',
          `${manifest.itemId}/bodyStage ${profile.bodyStage}: adjustment attachment ${adjustment.attachmentId} is missing`,
        );
      }
      if (
        adjustment.meshOverrideId &&
        !profile.meshes.some((mesh) => mesh.id === adjustment.meshOverrideId)
      ) {
        fail(
          'hasValidMeshIndices',
          `${manifest.itemId}/bodyStage ${profile.bodyStage}: adjustment mesh ${adjustment.meshOverrideId} is missing`,
        );
      }
    }
    if (adjustment.textureOverrideId) {
      const textureError = validateRegisteredAsset(
        adjustment.textureOverrideId,
        context.assetRegistry,
        'texture',
      );
      if (textureError) {
        fail('hasValidAssets', `${manifest.itemId}: ${textureError}`);
      }
    }
    if (
      adjustment.layerOrderOverride !== undefined &&
      !Number.isInteger(adjustment.layerOrderOverride)
    ) {
      fail('hasValidLayerOrder', `${manifest.itemId}: adjustment layer order is invalid`);
    }
  }

  for (const rule of manifest.drawOrderRules ?? []) {
    if (!supportedAnimationSet.has(rule.animationName)) {
      fail(
        'hasAllRequiredAnimations',
        `${manifest.itemId}: draw-order rule uses unsupported animation ${rule.animationName}`,
      );
    }
    if (
      !Number.isFinite(rule.timelinePosition) ||
      rule.timelinePosition < 0 ||
      rule.timelinePosition > 1
    ) {
      fail('hasValidLayerOrder', `${manifest.itemId}: draw-order timeline position is invalid`);
    }
    if (duplicateValues(rule.slotOrder).length > 0) {
      fail('hasValidLayerOrder', `${manifest.itemId}: draw-order rule repeats a slot`);
    }
    for (const slotName of rule.slotOrder) {
      if (!slotByName.has(slotName)) {
        fail('hasValidLayerOrder', `${manifest.itemId}: draw-order rule has unknown slot ${slotName}`);
      }
    }
  }

  const reviewedBodyStages = new Set(manifest.visualReview.reviewedBodyStages);
  const reviewedAnimations = new Set(manifest.visualReview.reviewedAnimations);
  const passedVisualTests =
    manifest.visualReview.visualTestsPassed &&
    expectedBodyStages.every((stage) => reviewedBodyStages.has(stage)) &&
    requiredAnimations.every((animation) => reviewedAnimations.has(animation));
  if (!passedVisualTests) {
    warnings.push(`${manifest.itemId}: visual regression review is incomplete`);
  }
  if (!manifest.animationAdjustments?.length) {
    warnings.push(`${manifest.itemId}: no animation-specific tailoring adjustments`);
  }

  const isValid = Object.values(checks).every(Boolean) && errors.length === 0;
  return {
    itemId: manifest.itemId,
    ...checks,
    isValid,
    isProductionReady:
      manifest.productionCandidate && isValid && passedVisualTests,
    passedVisualTests,
    errors,
    warnings,
  };
}

export function isClothingProductionReady(
  status: ClothingValidationStatus,
): boolean {
  return status.isProductionReady;
}

export function validateClothingCatalog(
  manifests: readonly ClothingManifest[],
  context: ClothingValidationContext,
): Readonly<Record<string, ClothingValidationStatus>> {
  return Object.fromEntries(
    manifests.map((manifest) => [
      manifest.itemId,
      validateClothingManifest(manifest, context),
    ]),
  );
}
