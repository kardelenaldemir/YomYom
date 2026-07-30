import {
  EQUIPMENT_CATEGORY_SLOT,
  normalizeEquippedItems,
} from '../domain/equipment';
import type {
  EquipmentCategory,
  EquippedItems,
} from '../domain/models';

import { getBodyStagePreloadWindow } from './bodyTransition';
import {
  getProfileMesh,
  resolveExactBodyProfile,
  type AnimationDrawOrderRule,
  type ClothingAnimationAdjustment,
  type ClothingAttachment,
  type ClothingManifest,
  type ClothingMesh,
} from './clothing';
import { getBodyRigProfile } from './bodyProfiles';
import { resolveMeshOutline } from './meshOutline';
import {
  applyMatrix,
  invertMatrix,
  multiplyMatrices,
  resolveRestPose,
  resolveRigPose,
} from './pose';
import type {
  BodyRegion,
  BodyStage,
  CharacterAnimationName,
  Point2D,
  Rect2D,
  RigPose,
  RigSlotName,
  Transform2D,
} from './types';

const EQUIPMENT_CATEGORIES = Object.keys(
  EQUIPMENT_CATEGORY_SLOT,
) as EquipmentCategory[];

export interface RenderTriangle {
  points: readonly [Point2D, Point2D, Point2D];
}

export interface RenderAttachmentPlan {
  itemId: string;
  category: EquipmentCategory;
  attachment: ClothingAttachment;
  slotName: RigSlotName;
  layerOrder: number;
  textureId: string;
  maskId?: string;
  meshId: string;
  vertices: readonly Point2D[];
  triangles: readonly RenderTriangle[];
  /** Silhouette loop so the garment fills as one shape, not visible triangles. */
  outline: readonly Point2D[];
  bounds: Rect2D;
  palette: ClothingManifest['design']['palette'];
  designId: string;
}

export interface CharacterRenderPlan {
  bodyStage: BodyStage;
  animationName: CharacterAnimationName;
  progress: number;
  pose: RigPose;
  bindPose: RigPose;
  drawOrder: readonly RigSlotName[];
  attachments: readonly RenderAttachmentPlan[];
  visibleItemIds: readonly string[];
  suppressedItemIds: readonly string[];
  hiddenEquipmentSlots: readonly EquipmentCategory[];
  hiddenBodyRegions: readonly BodyRegion[];
  activeMaskIds: readonly string[];
  preloadBodyStages: readonly BodyStage[];
  errors: readonly string[];
}

export interface BuildCharacterRenderPlanInput {
  bodyStage: BodyStage;
  animationName: CharacterAnimationName;
  progress: number;
  equipment?: Partial<EquippedItems> | null;
  manifestsById: Readonly<Record<string, ClothingManifest>>;
  /** Allows animation transition blending to feed one shared pose to body and clothes. */
  poseOverride?: RigPose;
}

interface EquippedManifest {
  category: EquipmentCategory;
  itemId: string;
  manifest: ClothingManifest;
}

function equippedManifests(
  equipment: Partial<EquippedItems> | null | undefined,
  manifestsById: Readonly<Record<string, ClothingManifest>>,
): { resolved: EquippedManifest[]; missing: string[] } {
  const normalized = normalizeEquippedItems(equipment);
  const resolved: EquippedManifest[] = [];
  const missing: string[] = [];

  for (const category of EQUIPMENT_CATEGORIES) {
    const value = normalized[EQUIPMENT_CATEGORY_SLOT[category]];
    if (typeof value !== 'string' || !value) continue;
    const manifest = manifestsById[value];
    if (!manifest) {
      missing.push(value);
      continue;
    }
    resolved.push({ category, itemId: value, manifest });
  }

  return { resolved, missing };
}

function resolveVisibleManifests(entries: readonly EquippedManifest[]): {
  visible: EquippedManifest[];
  suppressed: EquippedManifest[];
  hiddenSlots: EquipmentCategory[];
} {
  const hiddenSlots = new Set<EquipmentCategory>();

  // Full-body and later front accessories are authoritative occluders, while
  // stored equipment ids remain untouched for instant restoration.
  for (const entry of entries) {
    for (const category of entry.manifest.occlusionRules?.hideEquipmentSlots ?? []) {
      if (category !== entry.category) hiddenSlots.add(category);
    }
  }

  const visible = entries.filter((entry) => !hiddenSlots.has(entry.category));
  const suppressed = entries.filter((entry) => hiddenSlots.has(entry.category));
  return { visible, suppressed, hiddenSlots: [...hiddenSlots] };
}

function resolveBodyOcclusion(entries: readonly EquippedManifest[]): BodyRegion[] {
  const hidden = new Set<BodyRegion>();
  for (const entry of entries) {
    for (const region of entry.manifest.occlusionRules?.hideBodyRegions ?? []) {
      hidden.add(region);
    }
  }
  for (const entry of entries) {
    for (const region of entry.manifest.occlusionRules?.revealBodyRegions ?? []) {
      hidden.delete(region);
    }
  }
  return [...hidden];
}

function resolveDrawOrder(
  base: readonly RigSlotName[],
  entries: readonly EquippedManifest[],
  animationName: CharacterAnimationName,
  progress: number,
): readonly RigSlotName[] {
  let drawOrder = [...base];
  for (const entry of entries) {
    let selected: AnimationDrawOrderRule | undefined;
    for (const rule of entry.manifest.drawOrderRules ?? []) {
      if (rule.animationName === animationName && rule.timelinePosition <= progress) {
        if (!selected || selected.timelinePosition <= rule.timelinePosition) selected = rule;
      }
    }
    if (selected?.slotOrder.length) {
      const declared = new Set(selected.slotOrder);
      drawOrder = [
        ...selected.slotOrder,
        ...drawOrder.filter((slot) => !declared.has(slot)),
      ];
    }
  }
  return drawOrder;
}

function resolveAdjustment(
  manifest: ClothingManifest,
  attachmentId: string,
  bodyStage: BodyStage,
  animationName: CharacterAnimationName,
): ClothingAnimationAdjustment | undefined {
  return [...(manifest.animationAdjustments ?? [])]
    .reverse()
    .find((adjustment) =>
      adjustment.attachmentId === attachmentId &&
      adjustment.animationName === animationName &&
      (adjustment.bodyStage === undefined || adjustment.bodyStage === bodyStage));
}

function mergeTransform(
  base: Transform2D,
  adjustment?: ClothingAnimationAdjustment['transform'],
): Transform2D {
  return {
    x: base.x + (adjustment?.x ?? 0),
    y: base.y + (adjustment?.y ?? 0),
    rotation: base.rotation + (adjustment?.rotation ?? 0),
    scaleX: base.scaleX * (adjustment?.scaleX ?? 1),
    scaleY: base.scaleY * (adjustment?.scaleY ?? 1),
    opacity: base.opacity * (adjustment?.opacity ?? 1),
  };
}

function skinMesh(
  mesh: ClothingMesh,
  bindPose: RigPose,
  pose: RigPose,
): Point2D[] {
  const skinMatrices = new Map<string, ReturnType<typeof multiplyMatrices>>();
  return mesh.vertices.map((vertex) => {
    let x = 0;
    let y = 0;
    for (const weight of vertex.weights) {
      let skinMatrix = skinMatrices.get(weight.boneName);
      if (!skinMatrix) {
        skinMatrix = multiplyMatrices(
          pose.bones[weight.boneName].world,
          invertMatrix(bindPose.bones[weight.boneName].world),
        );
        skinMatrices.set(weight.boneName, skinMatrix);
      }
      const point = applyMatrix(skinMatrix, vertex);
      x += point.x * weight.weight;
      y += point.y * weight.weight;
    }
    return { x, y };
  });
}

function applyAttachmentTransform(
  points: readonly Point2D[],
  transform: Transform2D,
): Point2D[] {
  if (!points.length) return [];
  const center = points.reduce(
    (total, point) => ({ x: total.x + point.x, y: total.y + point.y }),
    { x: 0, y: 0 },
  );
  center.x /= points.length;
  center.y /= points.length;
  const radians = transform.rotation * Math.PI / 180;
  const cosine = Math.cos(radians);
  const sine = Math.sin(radians);

  return points.map((point) => {
    const localX = (point.x - center.x) * transform.scaleX;
    const localY = (point.y - center.y) * transform.scaleY;
    return {
      x: center.x + localX * cosine - localY * sine + transform.x,
      y: center.y + localX * sine + localY * cosine + transform.y,
    };
  });
}

function boundsFor(points: readonly Point2D[]): Rect2D {
  if (!points.length) return { x: 0, y: 0, width: 0, height: 0 };
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return {
    x,
    y,
    width: Math.max(...xs) - x,
    height: Math.max(...ys) - y,
  };
}

function trianglesFor(
  vertices: readonly Point2D[],
  indices: readonly number[],
): RenderTriangle[] {
  const triangles: RenderTriangle[] = [];
  for (let index = 0; index < indices.length; index += 3) {
    const first = vertices[indices[index]];
    const second = vertices[indices[index + 1]];
    const third = vertices[indices[index + 2]];
    if (first && second && third) triangles.push({ points: [first, second, third] });
  }
  return triangles;
}

export function buildCharacterRenderPlan(
  input: BuildCharacterRenderPlanInput,
): CharacterRenderPlan {
  const bodyProfile = getBodyRigProfile(input.bodyStage);
  const bindPose = resolveRestPose(bodyProfile);
  const pose = input.poseOverride ?? resolveRigPose(
    bodyProfile,
    input.animationName,
    input.progress,
  );
  const equipped = equippedManifests(input.equipment, input.manifestsById);
  const visibility = resolveVisibleManifests(equipped.resolved);
  const hiddenBodyRegions = resolveBodyOcclusion(visibility.visible);
  const drawOrder = resolveDrawOrder(
    pose.drawOrder,
    visibility.visible,
    input.animationName,
    input.progress,
  );
  const slotRank = new Map(drawOrder.map((slot, index) => [slot, index]));
  const attachments: RenderAttachmentPlan[] = [];
  const errors = equipped.missing.map((itemId) => `${itemId}: clothing manifest is missing`);

  for (const entry of visibility.visible) {
    const profile = resolveExactBodyProfile(entry.manifest, input.bodyStage);
    if (!profile) {
      errors.push(`${entry.itemId}: exact bodyStage ${input.bodyStage} profile is missing`);
      continue;
    }

    for (const attachment of profile.attachments) {
      const adjustment = resolveAdjustment(
        entry.manifest,
        attachment.id,
        input.bodyStage,
        input.animationName,
      );
      const meshId = adjustment?.meshOverrideId ?? attachment.meshId;
      const mesh = getProfileMesh(profile, meshId);
      if (!mesh) {
        errors.push(`${entry.itemId}/${attachment.id}: mesh ${meshId} is missing`);
        continue;
      }
      const transform = mergeTransform(attachment.defaultTransform, adjustment?.transform);
      const vertices = applyAttachmentTransform(skinMesh(mesh, bindPose, pose), transform);
      const slotIndex = slotRank.get(attachment.slotName) ?? drawOrder.length;
      const localLayer = (adjustment?.layerOrderOverride ?? attachment.layerOrder) % 100;

      attachments.push({
        itemId: entry.itemId,
        category: entry.category,
        attachment,
        slotName: attachment.slotName,
        layerOrder: slotIndex * 100 + localLayer,
        textureId: adjustment?.textureOverrideId ?? attachment.textureId,
        maskId: attachment.occlusionMaskId,
        meshId,
        vertices,
        triangles: trianglesFor(vertices, mesh.triangleIndices),
        outline: resolveMeshOutline(vertices, mesh.triangleIndices),
        bounds: boundsFor(vertices),
        palette: entry.manifest.design.palette,
        designId: entry.manifest.design.designId,
      });
    }
  }

  attachments.sort((left, right) =>
    left.layerOrder - right.layerOrder ||
    left.itemId.localeCompare(right.itemId) ||
    left.attachment.id.localeCompare(right.attachment.id));

  return {
    bodyStage: input.bodyStage,
    animationName: input.animationName,
    progress: input.progress,
    pose,
    bindPose,
    drawOrder,
    attachments,
    visibleItemIds: visibility.visible.map((entry) => entry.itemId),
    suppressedItemIds: visibility.suppressed.map((entry) => entry.itemId),
    hiddenEquipmentSlots: visibility.hiddenSlots,
    hiddenBodyRegions,
    activeMaskIds: Array.from(new Set(visibility.visible.flatMap(
      (entry) => entry.manifest.occlusionRules?.maskIds ?? [],
    ))),
    preloadBodyStages: getBodyStagePreloadWindow(input.bodyStage),
    errors,
  };
}
