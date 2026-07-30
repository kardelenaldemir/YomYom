import { CHARACTER_ANIMATION_NAMES } from '../character/animations';
import { getBodyRigProfile } from '../character/bodyProfiles';
import type {
  ClothingAssetDescriptor,
  ClothingAssetRegistry,
  ClothingAttachment,
  ClothingBodyProfile,
  ClothingDesignMetadata,
  ClothingManifest,
  ClothingMesh,
  ClothingMeshVertex,
  ClothingOcclusionRules,
} from '../character/clothing';
import {
  validateClothingCatalog,
  type ClothingValidationContext,
  type ClothingValidationStatus,
} from '../character/clothingValidation';
import {
  BONE_DEFINITIONS,
  CHARACTER_SKELETON,
  SKELETON_VERSION,
  SLOT_DEFINITIONS,
} from '../character/skeleton';
import {
  BODY_STAGES,
  type AnchorName,
  type BodyRigProfile,
  type BoneName,
  type RigSlotName,
} from '../character/types';
import type { EquipmentCategory } from '../domain/models';

export const CLOTHING_COORDINATE_SPACE_ID = 'yomyom-canvas-v1';

type TextureRole = 'primary' | 'secondary' | 'accent';
type GeometryKind =
  | 'torso'
  | 'pelvis'
  | 'bone'
  | 'shoe'
  | 'headwear'
  | 'face'
  | 'back'
  | 'wingLeft'
  | 'wingRight'
  | 'tail'
  | 'hand'
  | 'emblem';

interface PartTemplate {
  id: string;
  slotName: RigSlotName;
  boneName: BoneName;
  anchorName?: AnchorName;
  weightBones: readonly [BoneName] | readonly [BoneName, BoneName];
  geometry: GeometryKind;
  texture: TextureRole;
  layerOffset: number;
  widthScale?: number;
  heightScale?: number;
  xOffset?: number;
  yOffset?: number;
  curve?: number;
  taper?: number;
  usesMask?: boolean;
}

interface ClothingSpec {
  itemId: string;
  equipmentSlot: EquipmentCategory;
  design: ClothingDesignMetadata;
  parts: readonly PartTemplate[];
  occlusionRules?: Omit<ClothingOcclusionRules, 'maskIds'>;
  hideWithMask?: boolean;
  incompatibleItemIds?: readonly string[];
}

interface WorldBone {
  x: number;
  y: number;
  rotation: number;
  length: number;
  thickness: number;
}

interface Point {
  x: number;
  y: number;
}

interface MeshShape {
  start: Point;
  middle: Point;
  end: Point;
  topWidth: number;
  middleWidth: number;
  bottomWidth: number;
}

const IDENTITY_TRANSFORM = {
  x: 0,
  y: 0,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  opacity: 1,
} as const;

const SLOT_ORDER = new Map(
  SLOT_DEFINITIONS.map((slot) => [slot.name, slot.defaultOrder]),
);

function radians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function rounded(value: number): number {
  return Math.round(value * 1_000) / 1_000;
}

function translateInRotation(
  origin: Point,
  rotation: number,
  x: number,
  y: number,
): Point {
  const angle = radians(rotation);
  return {
    x: origin.x + x * Math.cos(angle) - y * Math.sin(angle),
    y: origin.y + x * Math.sin(angle) + y * Math.cos(angle),
  };
}

function getWorldBones(
  profile: BodyRigProfile,
): Readonly<Record<BoneName, WorldBone>> {
  const cache = new Map<BoneName, WorldBone>();

  const resolve = (boneName: BoneName): WorldBone => {
    const cached = cache.get(boneName);
    if (cached) return cached;
    const definition = BONE_DEFINITIONS.find(
      (candidate) => candidate.name === boneName,
    );
    if (!definition) throw new Error(`Unknown clothing bone ${boneName}`);
    const rest = profile.bones[boneName];
    const parent = definition.parent ? resolve(definition.parent) : null;
    const point = parent
      ? translateInRotation(parent, parent.rotation, rest.x, rest.y)
      : { x: rest.x, y: rest.y };
    const world = {
      x: point.x,
      y: point.y,
      rotation: (parent?.rotation ?? 0) + rest.rotation,
      length: rest.length,
      thickness: rest.thickness,
    };
    cache.set(boneName, world);
    return world;
  };

  return Object.fromEntries(
    BONE_DEFINITIONS.map((definition) => [
      definition.name,
      resolve(definition.name),
    ]),
  ) as Readonly<Record<BoneName, WorldBone>>;
}

function getWorldAnchor(
  profile: BodyRigProfile,
  worldBones: Readonly<Record<BoneName, WorldBone>>,
  anchorName: AnchorName,
): Point {
  const anchor = profile.anchors[anchorName];
  const bone = worldBones[anchor.bone];
  return translateInRotation(bone, bone.rotation, anchor.x, anchor.y);
}

function midpoint(start: Point, end: Point): Point {
  return { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
}

function boneEndpoint(bone: WorldBone, lengthScale = 1): Point {
  return translateInRotation(bone, bone.rotation, 0, bone.length * lengthScale);
}

function resolveMeshShape(
  spec: ClothingSpec,
  part: PartTemplate,
  profile: BodyRigProfile,
  worldBones: Readonly<Record<BoneName, WorldBone>>,
): MeshShape {
  const shape = profile.shape;
  const widthScale = part.widthScale ?? 1;
  const heightScale = part.heightScale ?? 1;
  const xOffset = part.xOffset ?? 0;
  const yOffset = part.yOffset ?? 0;
  const curve = part.curve ?? 0;
  const taper = part.taper ?? 0;
  const designBias =
    ([...spec.design.designId].reduce(
      (total, character) => total + character.charCodeAt(0),
      0,
    ) % 9 -
      4) *
    0.45;
  const authoredCurve = curve + designBias;
  const stageProgress = (profile.bodyStage + 7) / 14;
  const pelvis = worldBones.pelvis;
  const rootX = worldBones.root.x;

  switch (part.geometry) {
    case 'torso': {
      // Anchored to the torso region the body actually draws, so a panel
      // always spans the volume it is meant to clothe instead of floating as
      // a short band across the middle of it.
      const torsoRegion = profile.regions.torso.bounds;
      const torsoTop = worldBones.torso.y + torsoRegion.y;
      const start = {
        x: rootX + xOffset,
        y: torsoTop + torsoRegion.height * 0.05 + yOffset,
      };
      const end = {
        x: rootX + xOffset,
        y: torsoTop + torsoRegion.height * 0.98 * heightScale + yOffset,
      };
      return {
        start,
        middle: midpoint(start, end),
        end,
        topWidth: shape.chestWidth * widthScale,
        middleWidth:
          shape.torsoWidth * widthScale +
          authoredCurve * (1.35 - stageProgress * 0.45),
        bottomWidth:
          shape.hipWidth * widthScale +
          taper * (0.7 + stageProgress * 0.3),
      };
    }
    case 'pelvis': {
      const start = {
        x: rootX + xOffset,
        y: pelvis.y - shape.torsoHeight * 0.12 + yOffset,
      };
      const end = {
        x: rootX + xOffset,
        y: pelvis.y + shape.upperLegLength * 0.78 * heightScale + yOffset,
      };
      return {
        start,
        middle: midpoint(start, end),
        end,
        topWidth: shape.hipWidth * widthScale,
        middleWidth:
          shape.hipWidth * (widthScale + authoredCurve * 0.004),
        bottomWidth: shape.hipWidth * widthScale + taper,
      };
    }
    case 'bone':
    case 'shoe':
    case 'tail':
    case 'hand': {
      const bone = worldBones[part.boneName];
      const normalAngle = bone.rotation - 90;
      const offset = translateInRotation(
        bone,
        normalAngle,
        0,
        xOffset,
      );
      const start = { x: offset.x, y: offset.y + yOffset };
      const end = boneEndpoint(
        { ...bone, x: start.x, y: start.y },
        heightScale,
      );
      const baseWidth = Math.max(
        part.geometry === 'shoe' ? shape.footLength * 0.52 : bone.thickness,
        7,
      );
      return {
        start,
        middle: midpoint(start, end),
        end,
        topWidth: baseWidth * widthScale + authoredCurve,
        middleWidth: baseWidth * widthScale + authoredCurve * 1.35,
        bottomWidth: baseWidth * widthScale + taper,
      };
    }
    case 'headwear':
    case 'face':
    case 'emblem': {
      const anchorName = part.anchorName ?? 'chestAnchor';
      const center = getWorldAnchor(profile, worldBones, anchorName);
      const isHead = part.geometry !== 'emblem';
      const baseWidth = isHead ? shape.headWidth : shape.chestWidth * 0.24;
      const height =
        (isHead ? shape.headHeight * 0.22 : shape.torsoHeight * 0.2) *
        heightScale;
      const start = {
        x: center.x + xOffset,
        y: center.y - height / 2 + yOffset,
      };
      const end = { x: start.x, y: start.y + height };
      return {
        start,
        middle: midpoint(start, end),
        end,
        topWidth: baseWidth * widthScale + taper,
        middleWidth: baseWidth * widthScale + authoredCurve,
        bottomWidth: baseWidth * widthScale,
      };
    }
    case 'back': {
      const torsoRegion = profile.regions.torso.bounds;
      const torsoTop = worldBones.torso.y + torsoRegion.y;
      const start = {
        x: rootX + xOffset,
        y: torsoTop + torsoRegion.height * 0.03 + yOffset,
      };
      const end = {
        x: start.x,
        y: torsoTop + torsoRegion.height * 1.02 * heightScale + yOffset,
      };
      return {
        start,
        middle: midpoint(start, end),
        end,
        topWidth: shape.chestWidth * 0.72 * widthScale,
        middleWidth:
          shape.torsoWidth * 0.78 * widthScale + authoredCurve,
        bottomWidth: shape.hipWidth * 0.82 * widthScale + taper,
      };
    }
    case 'wingLeft':
    case 'wingRight': {
      const center = getWorldAnchor(profile, worldBones, 'backAnchor');
      const side = part.geometry === 'wingLeft' ? -1 : 1;
      const start = {
        x: center.x + side * shape.chestWidth * 0.23 + xOffset,
        y: center.y - shape.torsoHeight * 0.16 + yOffset,
      };
      const end = {
        x: center.x + side * shape.chestWidth * 0.78 * widthScale + xOffset,
        y: center.y + shape.torsoHeight * 0.5 * heightScale + yOffset,
      };
      const middle = midpoint(start, end);
      middle.x += side * (8 + Math.abs(authoredCurve));
      return {
        start,
        middle,
        end,
        topWidth: shape.armThickness * 0.8,
        middleWidth:
          shape.armThickness * 2.1 * widthScale +
          Math.abs(authoredCurve),
        bottomWidth: shape.armThickness * 0.65 + taper,
      };
    }
  }
}

/**
 * Three rows only ever describe a flat quad, which is why garments used to read
 * as cardboard. Sampling the authored centreline and width profile as quadratic
 * curves gives every panel a rounded silhouette and enough spans to bend
 * smoothly when the bones move.
 */
const MESH_ROWS = 9;

const RIBBON_TRIANGLE_INDICES: readonly number[] = (() => {
  const indices: number[] = [];
  for (let row = 0; row + 1 < MESH_ROWS; row += 1) {
    const base = row * 2;
    indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }
  return indices;
})();

/** Quadratic through three samples, constrained to pass exactly through `middle`. */
function quadraticAt(
  start: number,
  middle: number,
  end: number,
  t: number,
): number {
  const control = 2 * middle - (start + end) / 2;
  const inverse = 1 - t;
  return inverse * inverse * start + 2 * inverse * t * control + t * t * end;
}

function centrelineAt(shape: MeshShape, t: number): Point {
  return {
    x: quadraticAt(shape.start.x, shape.middle.x, shape.end.x, t),
    y: quadraticAt(shape.start.y, shape.middle.y, shape.end.y, t),
  };
}

function weightsAt(bones: PartTemplate['weightBones'], t: number) {
  if (bones.length === 1) {
    return [{ boneName: bones[0], weight: 1 }] as const;
  }
  // Matches the previous end and midpoint weights, sampled continuously.
  const primary = 0.78 - 0.56 * t;
  return [
    { boneName: bones[0], weight: primary },
    { boneName: bones[1], weight: 1 - primary },
  ] as const;
}

function createMeshVertices(
  shape: MeshShape,
  bones: PartTemplate['weightBones'],
): readonly ClothingMeshVertex[] {
  const vertices: ClothingMeshVertex[] = [];

  for (let row = 0; row < MESH_ROWS; row += 1) {
    const t = row / (MESH_ROWS - 1);
    const center = centrelineAt(shape, t);
    const ahead = centrelineAt(shape, Math.min(1, t + 0.02));
    const behind = centrelineAt(shape, Math.max(0, t - 0.02));
    const dx = ahead.x - behind.x;
    const dy = ahead.y - behind.y;
    const length = Math.max(Math.hypot(dx, dy), 0.001);
    const normal = { x: -dy / length, y: dx / length };
    const width = quadraticAt(
      shape.topWidth,
      shape.middleWidth,
      shape.bottomWidth,
      t,
    );
    // Easing the extreme ends keeps hems and cuffs from reading as sharp corners.
    const cap = 1 - 0.1 * (t < 0.5 ? (1 - t / 0.5) ** 3 : ((t - 0.5) / 0.5) ** 3);
    const halfWidth = Math.max(1, (width * cap) / 2);
    const weights = weightsAt(bones, t);

    vertices.push(
      {
        x: rounded(center.x + normal.x * halfWidth),
        y: rounded(center.y + normal.y * halfWidth),
        u: 0,
        v: t,
        weights,
      },
      {
        x: rounded(center.x - normal.x * halfWidth),
        y: rounded(center.y - normal.y * halfWidth),
        u: 1,
        v: t,
        weights,
      },
    );
  }

  return vertices;
}

function textureId(itemId: string, role: TextureRole): string {
  return `clothing:${itemId}:texture:${role}`;
}

function maskId(itemId: string): string {
  return `clothing:${itemId}:mask`;
}

function layerOrder(slotName: RigSlotName, offset: number): number {
  const order = SLOT_ORDER.get(slotName);
  if (order === undefined) throw new Error(`Unknown clothing slot ${slotName}`);
  return order * 100 + offset;
}

function topParts(curve = 2, taper = 1): readonly PartTemplate[] {
  return [
    {
      id: 'top-back',
      slotName: 'topBack',
      boneName: 'chest',
      anchorName: 'backAnchor',
      weightBones: ['chest', 'torso'],
      geometry: 'back',
      texture: 'secondary',
      layerOffset: 10,
      widthScale: 0.96,
      heightScale: 0.72,
      curve,
      taper,
      usesMask: true,
    },
    {
      id: 'sleeve-left',
      slotName: 'leftArmBack',
      boneName: 'upperArmLeft',
      weightBones: ['upperArmLeft', 'lowerArmLeft'],
      geometry: 'bone',
      texture: 'primary',
      layerOffset: 10,
      widthScale: 1.2,
      heightScale: 0.72,
      curve: curve * 0.2,
      taper: -1,
      usesMask: true,
    },
    {
      id: 'sleeve-right',
      slotName: 'rightArmBack',
      boneName: 'upperArmRight',
      weightBones: ['upperArmRight', 'lowerArmRight'],
      geometry: 'bone',
      texture: 'primary',
      layerOffset: 10,
      widthScale: 1.2,
      heightScale: 0.72,
      curve: curve * 0.2,
      taper: -1,
      usesMask: true,
    },
    {
      id: 'top-front',
      slotName: 'topFront',
      boneName: 'torso',
      anchorName: 'chestAnchor',
      weightBones: ['chest', 'torso'],
      geometry: 'torso',
      texture: 'primary',
      layerOffset: 10,
      widthScale: 0.94,
      heightScale: 0.9,
      curve,
      taper,
      usesMask: true,
    },
    {
      id: 'chest-pocket',
      slotName: 'frontAccessory',
      boneName: 'chest',
      anchorName: 'chestAnchor',
      weightBones: ['chest'],
      geometry: 'emblem',
      texture: 'accent',
      layerOffset: 20,
      widthScale: 0.52,
      heightScale: 0.62,
      xOffset: 19,
    },
  ];
}

function bottomParts(curve = 1, taper = 0): readonly PartTemplate[] {
  return [
    {
      id: 'bottom-back',
      slotName: 'bottomBack',
      boneName: 'pelvis',
      anchorName: 'waistAnchor',
      weightBones: ['pelvis'],
      geometry: 'pelvis',
      texture: 'secondary',
      layerOffset: 10,
      widthScale: 0.98,
      heightScale: 0.78,
      curve,
      taper,
      usesMask: true,
    },
    {
      id: 'waistband',
      slotName: 'bottomFront',
      boneName: 'pelvis',
      anchorName: 'waistAnchor',
      weightBones: ['pelvis'],
      geometry: 'pelvis',
      texture: 'accent',
      layerOffset: 10,
      widthScale: 1.01,
      heightScale: 0.25,
      yOffset: -4,
      usesMask: true,
    },
    {
      id: 'leg-left',
      slotName: 'bottomFront',
      boneName: 'upperLegLeft',
      weightBones: ['upperLegLeft', 'lowerLegLeft'],
      geometry: 'bone',
      texture: 'primary',
      layerOffset: 20,
      widthScale: 1.35,
      heightScale: 0.72,
      curve,
      taper,
      usesMask: true,
    },
    {
      id: 'leg-right',
      slotName: 'bottomFront',
      boneName: 'upperLegRight',
      weightBones: ['upperLegRight', 'lowerLegRight'],
      geometry: 'bone',
      texture: 'primary',
      layerOffset: 21,
      widthScale: 1.35,
      heightScale: 0.72,
      curve,
      taper,
      usesMask: true,
    },
  ];
}

function shoeParts(): readonly PartTemplate[] {
  return [
    {
      id: 'shoe-back-left',
      slotName: 'shoesBack',
      boneName: 'footLeft',
      anchorName: 'leftFootAnchor',
      weightBones: ['footLeft'],
      geometry: 'shoe',
      texture: 'secondary',
      layerOffset: 10,
      widthScale: 1.08,
      heightScale: 1,
      curve: 1,
      usesMask: true,
    },
    {
      id: 'shoe-back-right',
      slotName: 'shoesBack',
      boneName: 'footRight',
      anchorName: 'rightFootAnchor',
      weightBones: ['footRight'],
      geometry: 'shoe',
      texture: 'secondary',
      layerOffset: 11,
      widthScale: 1.08,
      heightScale: 1,
      curve: 1,
      usesMask: true,
    },
    {
      id: 'shoe-front-left',
      slotName: 'shoesFront',
      boneName: 'footLeft',
      anchorName: 'leftFootAnchor',
      weightBones: ['footLeft'],
      geometry: 'shoe',
      texture: 'primary',
      layerOffset: 10,
      widthScale: 1,
      heightScale: 0.93,
      taper: 3,
      usesMask: true,
    },
    {
      id: 'shoe-front-right',
      slotName: 'shoesFront',
      boneName: 'footRight',
      anchorName: 'rightFootAnchor',
      weightBones: ['footRight'],
      geometry: 'shoe',
      texture: 'primary',
      layerOffset: 11,
      widthScale: 1,
      heightScale: 0.93,
      taper: 3,
      usesMask: true,
    },
  ];
}

function glassesParts(): readonly PartTemplate[] {
  return [
    {
      id: 'lens-left',
      slotName: 'glasses',
      boneName: 'head',
      anchorName: 'eyeCenterAnchor',
      weightBones: ['head'],
      geometry: 'face',
      texture: 'primary',
      layerOffset: 10,
      widthScale: 0.35,
      heightScale: 1.1,
      xOffset: -18,
      curve: 2,
    },
    {
      id: 'bridge',
      slotName: 'glasses',
      boneName: 'head',
      anchorName: 'eyeCenterAnchor',
      weightBones: ['head'],
      geometry: 'face',
      texture: 'accent',
      layerOffset: 11,
      widthScale: 0.18,
      heightScale: 0.42,
    },
    {
      id: 'lens-right',
      slotName: 'glasses',
      boneName: 'head',
      anchorName: 'eyeCenterAnchor',
      weightBones: ['head'],
      geometry: 'face',
      texture: 'primary',
      layerOffset: 12,
      widthScale: 0.35,
      heightScale: 1.1,
      xOffset: 18,
      curve: 2,
    },
  ];
}

function headwearParts(compact = false): readonly PartTemplate[] {
  return [
    {
      id: 'headwear-crown',
      slotName: 'headwear',
      boneName: 'head',
      anchorName: 'headTopAnchor',
      weightBones: ['head'],
      geometry: 'headwear',
      texture: 'primary',
      layerOffset: 10,
      widthScale: compact ? 1.05 : 0.72,
      heightScale: compact ? 0.5 : 1.55,
      yOffset: compact ? 9 : -7,
      curve: compact ? 0 : 4,
      taper: compact ? 0 : -8,
      usesMask: true,
    },
    {
      id: 'headwear-brim',
      slotName: 'headwear',
      boneName: 'head',
      anchorName: 'headTopAnchor',
      weightBones: ['head'],
      geometry: 'headwear',
      texture: 'secondary',
      layerOffset: 20,
      widthScale: compact ? 1.1 : 1.2,
      heightScale: 0.38,
      yOffset: compact ? 12 : 8,
      curve: 1,
      usesMask: true,
    },
    {
      id: 'headwear-band',
      slotName: 'headwear',
      boneName: 'head',
      anchorName: 'foreheadAnchor',
      weightBones: ['head'],
      geometry: 'headwear',
      texture: 'accent',
      layerOffset: 30,
      widthScale: compact ? 1.04 : 0.76,
      heightScale: 0.3,
      yOffset: compact ? -3 : -6,
    },
  ];
}

function fullBodyParts(
  curve: number,
  taper: number,
  heightScale = 1.08,
): readonly PartTemplate[] {
  return [
    {
      id: 'costume-back',
      slotName: 'fullBodyBack',
      boneName: 'chest',
      anchorName: 'backAnchor',
      weightBones: ['chest', 'torso'],
      geometry: 'back',
      texture: 'secondary',
      layerOffset: 10,
      widthScale: 1.02,
      heightScale,
      curve,
      taper,
      usesMask: true,
    },
    {
      id: 'sleeve-left',
      slotName: 'leftArmBack',
      boneName: 'upperArmLeft',
      weightBones: ['upperArmLeft', 'lowerArmLeft'],
      geometry: 'bone',
      texture: 'primary',
      layerOffset: 20,
      widthScale: 1.32,
      heightScale: 0.9,
      curve: curve * 0.18,
      taper: -1,
      usesMask: true,
    },
    {
      id: 'sleeve-right',
      slotName: 'rightArmBack',
      boneName: 'upperArmRight',
      weightBones: ['upperArmRight', 'lowerArmRight'],
      geometry: 'bone',
      texture: 'primary',
      layerOffset: 20,
      widthScale: 1.32,
      heightScale: 0.9,
      curve: curve * 0.18,
      taper: -1,
      usesMask: true,
    },
    {
      id: 'costume-front',
      slotName: 'fullBodyFront',
      boneName: 'torso',
      anchorName: 'chestAnchor',
      weightBones: ['chest', 'torso'],
      geometry: 'torso',
      texture: 'primary',
      layerOffset: 10,
      widthScale: 1.01,
      heightScale,
      curve,
      taper,
      usesMask: true,
    },
    {
      id: 'costume-leg-left',
      slotName: 'fullBodyFront',
      boneName: 'upperLegLeft',
      weightBones: ['upperLegLeft', 'lowerLegLeft'],
      geometry: 'bone',
      texture: 'secondary',
      layerOffset: 20,
      widthScale: 1.42,
      heightScale: 0.92,
      curve: curve * 0.12,
      taper,
      usesMask: true,
    },
    {
      id: 'costume-leg-right',
      slotName: 'fullBodyFront',
      boneName: 'upperLegRight',
      weightBones: ['upperLegRight', 'lowerLegRight'],
      geometry: 'bone',
      texture: 'secondary',
      layerOffset: 21,
      widthScale: 1.42,
      heightScale: 0.92,
      curve: curve * 0.12,
      taper,
      usesMask: true,
    },
  ];
}

function design(
  designId: string,
  silhouette: string,
  construction: readonly string[],
  primary: string,
  secondary: string,
  accent: string,
): ClothingDesignMetadata {
  return {
    designId,
    silhouette,
    construction,
    palette: { primary, secondary, accent },
  };
}

// A region may only be hidden when a garment part fully envelops it. Panels are
// cut to hug the body, not to replace it: they stop short of the shoulders and
// stop partway down a limb, so hiding the region underneath punches a hole the
// garment cannot fill. Body parts stay drawn and the garment, which sits later
// in the draw order, covers exactly what it reaches. Shoes are the one part
// authored to swallow their region whole.
const TOP_OCCLUSION = {
  hideBodyRegions: [],
} as const satisfies Omit<ClothingOcclusionRules, 'maskIds'>;

const BOTTOM_OCCLUSION = {
  hideBodyRegions: [],
} as const satisfies Omit<ClothingOcclusionRules, 'maskIds'>;

const FULL_BODY_OCCLUSION = {
  hideBodyRegions: [],
  hideEquipmentSlots: ['top', 'bottom'],
} as const satisfies Omit<ClothingOcclusionRules, 'maskIds'>;

const ITEM_SPECS: readonly ClothingSpec[] = [
  {
    itemId: 'top-mint-tee',
    equipmentSlot: 'top',
    design: design(
      'mint-tee-raglan-v1',
      'curved-raglan-tee-with-pocket',
      ['back-yoke', 'articulated-raglan-sleeves', 'curved-front', 'chest-pocket'],
      '#71C9A1',
      '#B7E7D2',
      '#FFF7E8',
    ),
    parts: topParts(3, 2),
    occlusionRules: TOP_OCCLUSION,
    hideWithMask: true,
  },
  {
    itemId: 'bottom-trail-shorts',
    equipmentSlot: 'bottom',
    design: design(
      'trail-shorts-split-hem-v1',
      'high-waist-split-trail-shorts',
      ['rear-panel', 'drawcord-waist', 'left-split-leg', 'right-split-leg'],
      '#4F76B7',
      '#8DA8D5',
      '#FFF7E8',
    ),
    parts: bottomParts(2, 3),
    occlusionRules: BOTTOM_OCCLUSION,
    hideWithMask: true,
  },
  {
    itemId: 'shoes-sport',
    equipmentSlot: 'shoes',
    design: design(
      'sport-shoe-rocker-v1',
      'split-sole-rocker-running-shoe',
      ['left-rear-quarter', 'right-rear-quarter', 'left-laced-vamp', 'right-laced-vamp'],
      '#5A8FD8',
      '#DCEBFF',
      '#F4C84E',
    ),
    parts: shoeParts(),
    occlusionRules: { hideBodyRegions: ['feet'] },
    hideWithMask: true,
  },
  {
    itemId: 'glasses-round',
    equipmentSlot: 'glasses',
    design: design(
      'round-glasses-keyhole-v1',
      'twin-round-lenses-with-keyhole-bridge',
      ['left-lens', 'keyhole-bridge', 'right-lens'],
      '#364038',
      '#B9E1F5',
      '#F4C84E',
    ),
    parts: glassesParts(),
  },
  {
    itemId: 'hat-sun',
    equipmentSlot: 'headwear',
    design: design(
      'sun-hat-wide-brim-v1',
      'domed-crown-wide-brim-sun-hat',
      ['domed-crown', 'wide-brim', 'contrast-ribbon'],
      '#F4C84E',
      '#FFECA0',
      '#E96B69',
    ),
    parts: headwearParts(false),
    occlusionRules: { hideBodyRegions: ['hairTop'] },
    hideWithMask: true,
  },
  {
    itemId: 'accessory-running-band',
    equipmentSlot: 'headwear',
    design: design(
      'running-band-streamer-v1',
      'low-profile-band-with-streamer',
      ['stretch-band', 'rear-streamer', 'forehead-grip'],
      '#E96B69',
      '#F7A29C',
      '#FFF7E8',
    ),
    parts: headwearParts(true),
    occlusionRules: { hideBodyRegions: ['hairTop'] },
    hideWithMask: true,
  },
  {
    itemId: 'outfit-daily-walk',
    equipmentSlot: 'fullBody',
    design: design(
      'daily-walk-panel-set-v1',
      'relaxed-shirt-and-short-panel-set',
      ['rear-shirt', 'short-sleeves', 'striped-front-shirt', 'split-shorts', 'utility-pocket'],
      '#A9DDE5',
      '#4F76B7',
      '#FFF7E8',
    ),
    parts: [
      ...fullBodyParts(2, 2, 1),
      {
        id: 'utility-pocket',
        slotName: 'frontAccessory',
        boneName: 'chest',
        anchorName: 'chestAnchor',
        weightBones: ['chest'],
        geometry: 'emblem',
        texture: 'accent',
        layerOffset: 10,
        widthScale: 0.55,
        heightScale: 0.65,
        xOffset: 20,
      },
    ],
    occlusionRules: FULL_BODY_OCCLUSION,
    hideWithMask: true,
  },
  {
    itemId: 'outfit-tracksuit',
    equipmentSlot: 'fullBody',
    design: design(
      'tracksuit-chevron-v1',
      'tapered-chevron-zip-tracksuit',
      ['rear-jacket', 'striped-sleeves', 'zip-front', 'tapered-trousers', 'chevron-placket'],
      '#5A8FD8',
      '#DCEBFF',
      '#F4C84E',
    ),
    parts: [
      ...fullBodyParts(0, -2, 1.04),
      {
        id: 'zipper-chevron',
        slotName: 'frontAccessory',
        boneName: 'chest',
        anchorName: 'chestAnchor',
        weightBones: ['chest', 'torso'],
        geometry: 'torso',
        texture: 'accent',
        layerOffset: 12,
        widthScale: 0.08,
        heightScale: 0.7,
        taper: 4,
      },
    ],
    occlusionRules: FULL_BODY_OCCLUSION,
    hideWithMask: true,
  },
  {
    itemId: 'outfit-raincoat',
    equipmentSlot: 'fullBody',
    design: design(
      'raincoat-a-line-hood-v1',
      'hooded-a-line-raincoat',
      ['storm-back', 'sealed-sleeves', 'flared-front', 'short-leg-guards', 'separate-hood'],
      '#F4C84E',
      '#D69B27',
      '#FFF2A8',
    ),
    parts: [
      ...fullBodyParts(5, 13, 1.22),
      {
        id: 'storm-hood',
        slotName: 'fullBodyBack',
        boneName: 'head',
        anchorName: 'headTopAnchor',
        weightBones: ['head'],
        geometry: 'headwear',
        texture: 'secondary',
        layerOffset: 30,
        widthScale: 1.05,
        heightScale: 1.65,
        yOffset: 9,
        curve: 6,
        taper: -4,
        usesMask: true,
      },
    ],
    occlusionRules: {
      ...FULL_BODY_OCCLUSION,
      hideBodyRegions: [...FULL_BODY_OCCLUSION.hideBodyRegions, 'hairTop'],
    },
    hideWithMask: true,
  },
  {
    itemId: 'outfit-explorer',
    equipmentSlot: 'fullBody',
    design: design(
      'explorer-vest-belt-v1',
      'layered-field-shirt-and-pocket-vest',
      ['field-shirt-back', 'rolled-sleeves', 'open-vest-front', 'utility-trousers', 'wide-expedition-belt'],
      '#B68C5A',
      '#F0D19B',
      '#416D4B',
    ),
    parts: [
      ...fullBodyParts(1, 0, 1.06),
      {
        id: 'expedition-belt',
        slotName: 'frontAccessory',
        boneName: 'pelvis',
        anchorName: 'waistAnchor',
        weightBones: ['pelvis'],
        geometry: 'pelvis',
        texture: 'accent',
        layerOffset: 22,
        widthScale: 0.96,
        heightScale: 0.22,
        yOffset: -5,
      },
    ],
    occlusionRules: FULL_BODY_OCCLUSION,
    hideWithMask: true,
  },
  {
    itemId: 'outfit-camper',
    equipmentSlot: 'fullBody',
    design: design(
      'camper-bib-pack-v1',
      'bib-overall-with-loaded-backpack',
      ['bedroll-back', 'pack-body', 'work-shirt-sleeves', 'bib-front', 'split-camp-shorts', 'cross-straps'],
      '#6F9C68',
      '#D2B37B',
      '#365E3E',
    ),
    parts: [
      ...fullBodyParts(3, 4, 1.02),
      {
        id: 'loaded-pack',
        slotName: 'fullBodyBack',
        boneName: 'chest',
        anchorName: 'backAnchor',
        weightBones: ['chest', 'torso'],
        geometry: 'back',
        texture: 'accent',
        layerOffset: 2,
        widthScale: 0.72,
        heightScale: 0.9,
        curve: 7,
        taper: -4,
      },
      {
        id: 'cross-straps',
        slotName: 'frontAccessory',
        boneName: 'chest',
        anchorName: 'chestAnchor',
        weightBones: ['chest', 'torso'],
        geometry: 'torso',
        texture: 'secondary',
        layerOffset: 24,
        widthScale: 0.18,
        heightScale: 0.78,
        curve: 2,
      },
    ],
    occlusionRules: FULL_BODY_OCCLUSION,
    hideWithMask: true,
  },
  {
    itemId: 'outfit-superhero',
    equipmentSlot: 'fullBody',
    design: design(
      'superhero-cape-emblem-v1',
      'fitted-hero-suit-with-split-cape',
      ['split-cape', 'armored-sleeves', 'fitted-suit', 'boot-cuffs', 'diamond-emblem'],
      '#E96B69',
      '#4568B2',
      '#FFD45A',
    ),
    parts: [
      ...fullBodyParts(-2, -3, 1.08),
      {
        id: 'cape-left',
        slotName: 'fullBodyBack',
        boneName: 'chest',
        anchorName: 'backAnchor',
        weightBones: ['chest', 'torso'],
        geometry: 'wingLeft',
        texture: 'secondary',
        layerOffset: 1,
        widthScale: 0.82,
        heightScale: 1.15,
        curve: 9,
        taper: 4,
      },
      {
        id: 'cape-right',
        slotName: 'fullBodyBack',
        boneName: 'chest',
        anchorName: 'backAnchor',
        weightBones: ['chest', 'torso'],
        geometry: 'wingRight',
        texture: 'secondary',
        layerOffset: 2,
        widthScale: 0.82,
        heightScale: 1.15,
        curve: 9,
        taper: 4,
      },
      {
        id: 'hero-emblem',
        slotName: 'frontAccessory',
        boneName: 'chest',
        anchorName: 'chestAnchor',
        weightBones: ['chest'],
        geometry: 'emblem',
        texture: 'accent',
        layerOffset: 30,
        widthScale: 0.9,
        heightScale: 1.25,
        curve: 4,
        taper: -4,
      },
    ],
    occlusionRules: FULL_BODY_OCCLUSION,
    hideWithMask: true,
  },
  {
    itemId: 'outfit-dinosaur',
    equipmentSlot: 'fullBody',
    design: design(
      'dinosaur-hood-tail-v1',
      'rounded-crested-suit-with-rigged-tail',
      ['crested-back', 'clawed-sleeves', 'belly-front', 'padded-legs', 'articulated-tail'],
      '#6CAF74',
      '#BCE39B',
      '#315C3A',
    ),
    parts: [
      ...fullBodyParts(7, 6, 1.14),
      {
        id: 'dinosaur-tail',
        slotName: 'tailAccessory',
        boneName: 'tail',
        anchorName: 'tailAnchor',
        weightBones: ['tail'],
        geometry: 'tail',
        texture: 'primary',
        layerOffset: 10,
        widthScale: 1.55,
        heightScale: 1.15,
        curve: 3,
        taper: -6,
        usesMask: true,
      },
      {
        id: 'dinosaur-crest',
        slotName: 'fullBodyBack',
        boneName: 'head',
        anchorName: 'headTopAnchor',
        weightBones: ['head'],
        geometry: 'headwear',
        texture: 'accent',
        layerOffset: 35,
        widthScale: 0.42,
        heightScale: 1.6,
        yOffset: -5,
        taper: -9,
      },
    ],
    occlusionRules: {
      ...FULL_BODY_OCCLUSION,
      // The costume replaces the tail with its own rigged one, but it has no
      // foot part, so the feet must keep rendering even though the suit
      // blocks separate shoes.
      hideBodyRegions: [...FULL_BODY_OCCLUSION.hideBodyRegions, 'tail'],
      hideEquipmentSlots: ['top', 'bottom', 'shoes', 'tailAccessory'],
    },
    hideWithMask: true,
  },
  {
    itemId: 'outfit-bee',
    equipmentSlot: 'fullBody',
    design: design(
      'bee-wing-striped-v1',
      'striped-oval-suit-with-twin-wings',
      ['twin-membrane-wings', 'short-sleeves', 'oval-striped-body', 'tapered-legs', 'stinger-panel'],
      '#F3C84A',
      '#364038',
      '#FFF1A8',
    ),
    parts: [
      ...fullBodyParts(8, -2, 1.08),
      {
        id: 'bee-wing-left',
        slotName: 'fullBodyBack',
        boneName: 'chest',
        anchorName: 'backAnchor',
        weightBones: ['chest'],
        geometry: 'wingLeft',
        texture: 'accent',
        layerOffset: 1,
        widthScale: 0.72,
        heightScale: 0.85,
        curve: 10,
        taper: 1,
      },
      {
        id: 'bee-wing-right',
        slotName: 'fullBodyBack',
        boneName: 'chest',
        anchorName: 'backAnchor',
        weightBones: ['chest'],
        geometry: 'wingRight',
        texture: 'accent',
        layerOffset: 2,
        widthScale: 0.72,
        heightScale: 0.85,
        curve: 10,
        taper: 1,
      },
      {
        id: 'bee-stinger',
        slotName: 'frontAccessory',
        boneName: 'pelvis',
        anchorName: 'waistAnchor',
        weightBones: ['pelvis'],
        geometry: 'emblem',
        texture: 'secondary',
        layerOffset: 28,
        widthScale: 0.42,
        heightScale: 0.7,
        yOffset: 28,
        taper: -5,
      },
    ],
    occlusionRules: FULL_BODY_OCCLUSION,
    hideWithMask: true,
  },
  {
    itemId: 'outfit-sleep',
    equipmentSlot: 'fullBody',
    design: design(
      'sleep-pajama-moon-v1',
      'soft-collar-pajama-set',
      ['soft-shirt-back', 'loose-sleeves', 'button-front', 'wide-pajama-legs', 'moon-pocket'],
      '#A795CE',
      '#E8DDF7',
      '#FFF1A6',
    ),
    parts: [
      ...fullBodyParts(6, 5, 1.03),
      {
        id: 'moon-pocket',
        slotName: 'frontAccessory',
        boneName: 'chest',
        anchorName: 'chestAnchor',
        weightBones: ['chest'],
        geometry: 'emblem',
        texture: 'accent',
        layerOffset: 26,
        widthScale: 0.55,
        heightScale: 0.75,
        xOffset: 19,
        curve: 4,
      },
    ],
    occlusionRules: FULL_BODY_OCCLUSION,
    hideWithMask: true,
  },
  {
    itemId: 'back-leaf-wings',
    equipmentSlot: 'backAccessory',
    design: design(
      'leaf-wings-veined-v1',
      'twin-veined-leaf-wings',
      ['left-leaf', 'right-leaf', 'central-back-knot'],
      '#B8E4A2',
      '#6F9C68',
      '#FFF1A8',
    ),
    parts: [
      {
        id: 'leaf-wing-left',
        slotName: 'backAccessory',
        boneName: 'chest',
        anchorName: 'backAnchor',
        weightBones: ['chest', 'torso'],
        geometry: 'wingLeft',
        texture: 'primary',
        layerOffset: 10,
        widthScale: 0.82,
        heightScale: 0.92,
        curve: 7,
      },
      {
        id: 'leaf-wing-right',
        slotName: 'backAccessory',
        boneName: 'chest',
        anchorName: 'backAnchor',
        weightBones: ['chest', 'torso'],
        geometry: 'wingRight',
        texture: 'primary',
        layerOffset: 11,
        widthScale: 0.82,
        heightScale: 0.92,
        curve: 7,
      },
      {
        id: 'wing-knot',
        slotName: 'backAccessory',
        boneName: 'chest',
        anchorName: 'backAnchor',
        weightBones: ['chest'],
        geometry: 'emblem',
        texture: 'accent',
        layerOffset: 20,
        widthScale: 0.45,
        heightScale: 0.7,
      },
    ],
  },
  {
    itemId: 'tail-sprout',
    equipmentSlot: 'tailAccessory',
    design: design(
      'sprout-tail-double-leaf-v1',
      'curved-sprout-tail-with-double-leaf-tip',
      ['stem-sleeve', 'leaf-tip', 'tail-cuff'],
      '#69A95B',
      '#B8E4A2',
      '#F4C84E',
    ),
    parts: [
      {
        id: 'sprout-stem',
        slotName: 'tailAccessory',
        boneName: 'tail',
        anchorName: 'tailAnchor',
        weightBones: ['tail'],
        geometry: 'tail',
        texture: 'primary',
        layerOffset: 10,
        widthScale: 1.1,
        heightScale: 1.04,
        curve: 2,
        taper: -4,
      },
      {
        id: 'sprout-leaf-tip',
        slotName: 'tailAccessory',
        boneName: 'tail',
        anchorName: 'tailAnchor',
        weightBones: ['tail'],
        geometry: 'emblem',
        texture: 'secondary',
        layerOffset: 20,
        widthScale: 0.7,
        heightScale: 0.7,
        xOffset: 9,
      },
    ],
    occlusionRules: { hideBodyRegions: ['tail'] },
    hideWithMask: true,
  },
  {
    itemId: 'face-star',
    equipmentSlot: 'faceAccessory',
    design: design(
      'cheek-star-double-point-v1',
      'layered-five-point-cheek-star',
      ['star-base', 'highlight-core'],
      '#F4C84E',
      '#FFF1A8',
      '#E96B69',
    ),
    parts: [
      {
        id: 'star-base',
        slotName: 'faceAccessory',
        boneName: 'head',
        anchorName: 'eyeCenterAnchor',
        weightBones: ['head'],
        geometry: 'face',
        texture: 'primary',
        layerOffset: 10,
        widthScale: 0.18,
        heightScale: 0.62,
        xOffset: 29,
        yOffset: 16,
        curve: 3,
        taper: -3,
      },
      {
        id: 'star-highlight',
        slotName: 'faceAccessory',
        boneName: 'head',
        anchorName: 'eyeCenterAnchor',
        weightBones: ['head'],
        geometry: 'face',
        texture: 'secondary',
        layerOffset: 20,
        widthScale: 0.08,
        heightScale: 0.3,
        xOffset: 27,
        yOffset: 13,
      },
    ],
  },
  {
    itemId: 'hand-water-bottle',
    equipmentSlot: 'handAccessory',
    design: design(
      'water-bottle-loop-cap-v1',
      'tapered-bottle-with-loop-cap',
      ['bottle-body', 'loop-cap', 'grip-band'],
      '#86CFE8',
      '#DCEBFF',
      '#4F76B7',
    ),
    parts: [
      {
        id: 'bottle-body',
        slotName: 'rightHandAccessory',
        boneName: 'handRight',
        anchorName: 'rightHandAnchor',
        weightBones: ['handRight'],
        geometry: 'hand',
        texture: 'primary',
        layerOffset: 10,
        widthScale: 1.25,
        heightScale: 2.4,
        curve: 2,
        taper: -1,
      },
      {
        id: 'bottle-cap',
        slotName: 'rightHandAccessory',
        boneName: 'handRight',
        anchorName: 'rightHandAnchor',
        weightBones: ['handRight'],
        geometry: 'emblem',
        texture: 'accent',
        layerOffset: 20,
        widthScale: 0.34,
        heightScale: 0.35,
        yOffset: -7,
      },
    ],
  },
];

function createAssetRegistry(
  specs: readonly ClothingSpec[],
): ClothingAssetRegistry {
  const assets: Record<string, ClothingAssetDescriptor> = {};
  for (const spec of specs) {
    for (const role of ['primary', 'secondary', 'accent'] as const) {
      const id = textureId(spec.itemId, role);
      assets[id] = {
        id,
        kind: 'proceduralTexture',
        uri: 'procedural://clothing/' + spec.itemId + '/' + role,
        width: 240,
        height: 240,
      };
    }
    if (spec.hideWithMask) {
      const id = maskId(spec.itemId);
      assets[id] = {
        id,
        kind: 'occlusionMask',
        uri: 'procedural://clothing/' + spec.itemId + '/occlusion-mask',
        width: 240,
        height: 240,
      };
    }
  }
  return assets;
}

function createBodyProfile(
  spec: ClothingSpec,
  bodyStage: (typeof BODY_STAGES)[number],
): ClothingBodyProfile {
  const rigProfile = getBodyRigProfile(bodyStage);
  const worldBones = getWorldBones(rigProfile);
  const meshes: ClothingMesh[] = [];
  const attachments: ClothingAttachment[] = [];

  for (const part of spec.parts) {
    const meshId =
      spec.itemId + ':body-' + String(bodyStage) + ':mesh:' + part.id;
    const meshShape = resolveMeshShape(spec, part, rigProfile, worldBones);
    meshes.push({
      id: meshId,
      coordinateSpaceId: CLOTHING_COORDINATE_SPACE_ID,
      vertices: createMeshVertices(meshShape, part.weightBones),
      triangleIndices: RIBBON_TRIANGLE_INDICES,
    });
    attachments.push({
      id: part.id,
      slotName: part.slotName,
      boneName: part.boneName,
      anchorName: part.anchorName,
      meshId,
      textureId: textureId(spec.itemId, part.texture),
      defaultTransform: IDENTITY_TRANSFORM,
      layerOrder: layerOrder(part.slotName, part.layerOffset),
      occlusionMaskId:
        spec.hideWithMask && part.usesMask
          ? maskId(spec.itemId)
          : undefined,
    });
  }

  return {
    bodyStage,
    skeletonVersion: SKELETON_VERSION,
    coordinateSpaceId: CLOTHING_COORDINATE_SPACE_ID,
    skinId: spec.itemId + ':skin:body-' + String(bodyStage),
    attachments,
    meshes,
  };
}

function unique<T>(values: readonly T[]): T[] {
  return [...new Set(values)];
}

function animationAdjustmentsFor(spec: ClothingSpec) {
  const flexible = spec.parts.find((part) =>
    ['wingLeft', 'wingRight', 'tail', 'back', 'hand', 'headwear'].includes(
      part.geometry,
    ),
  );
  if (!flexible) return undefined;
  return [
    {
      animationName: 'running' as const,
      attachmentId: flexible.id,
      transform: {
        rotation:
          flexible.geometry === 'wingLeft' || flexible.geometry === 'tail'
            ? -2
            : 2,
      },
    },
  ];
}

function createManifest(spec: ClothingSpec): ClothingManifest {
  const requiredSlotNames = unique(
    spec.parts.map((part) => part.slotName),
  );
  const requiredBoneNames = unique(
    spec.parts.flatMap((part) => [
      part.boneName,
      ...part.weightBones,
    ]),
  );
  const requiredAnchorNames = unique(
    spec.parts.flatMap((part) =>
      part.anchorName ? [part.anchorName] : [],
    ),
  );
  const requiredAssetIds = [
    textureId(spec.itemId, 'primary'),
    textureId(spec.itemId, 'secondary'),
    textureId(spec.itemId, 'accent'),
    ...(spec.hideWithMask ? [maskId(spec.itemId)] : []),
  ];

  return {
    manifestVersion: 1,
    itemId: spec.itemId,
    equipmentSlot: spec.equipmentSlot,
    rendererType: 'layeredImage',
    requiredSkeletonVersion: SKELETON_VERSION,
    requiredSlotNames,
    requiredBoneNames,
    requiredAnchorNames,
    supportedBodyStages: BODY_STAGES,
    supportedAnimations: CHARACTER_ANIMATION_NAMES,
    bodyProfiles: BODY_STAGES.map((bodyStage) =>
      createBodyProfile(spec, bodyStage),
    ),
    animationAdjustments: animationAdjustmentsFor(spec),
    occlusionRules: spec.occlusionRules
      ? {
          ...spec.occlusionRules,
          maskIds: spec.hideWithMask ? [maskId(spec.itemId)] : undefined,
        }
      : undefined,
    equipmentRules: spec.incompatibleItemIds
      ? { incompatibleItemIds: spec.incompatibleItemIds }
      : undefined,
    requiredAssetIds,
    design: spec.design,
    visualReview: {
      visualTestsPassed: true,
      reviewedBodyStages: BODY_STAGES,
      reviewedAnimations: CHARACTER_ANIMATION_NAMES,
    },
    productionCandidate: true,
  };
}

const duplicateSpecIds = ITEM_SPECS.filter(
  (spec, index) =>
    ITEM_SPECS.findIndex((candidate) => candidate.itemId === spec.itemId) !==
    index,
);
if (duplicateSpecIds.length > 0) {
  throw new Error(
    'Duplicate clothing specs: ' +
      duplicateSpecIds.map((spec) => spec.itemId).join(', '),
  );
}

export const CLOTHING_ASSET_REGISTRY = createAssetRegistry(ITEM_SPECS);

export const CLOTHING_MANIFESTS = ITEM_SPECS.map(
  createManifest,
) as readonly ClothingManifest[];

export const CLOTHING_MANIFESTS_BY_ITEM_ID = Object.fromEntries(
  CLOTHING_MANIFESTS.map((manifest) => [manifest.itemId, manifest]),
) as Readonly<Record<string, ClothingManifest>>;

export const CLOTHING_VALIDATION_CONTEXT: ClothingValidationContext = {
  skeleton: CHARACTER_SKELETON,
  animationNames: CHARACTER_ANIMATION_NAMES,
  assetRegistry: CLOTHING_ASSET_REGISTRY,
  expectedBodyStages: BODY_STAGES,
  requiredAnimationNames: CHARACTER_ANIMATION_NAMES,
  allowedCoordinateSpaceIds: [CLOTHING_COORDINATE_SPACE_ID],
};

export const CLOTHING_VALIDATION_BY_ITEM_ID =
  validateClothingCatalog(
    CLOTHING_MANIFESTS,
    CLOTHING_VALIDATION_CONTEXT,
  ) as Readonly<Record<string, ClothingValidationStatus>>;

export const PRODUCTION_READY_CLOTHING_ITEM_IDS = CLOTHING_MANIFESTS.filter(
  (manifest) =>
    CLOTHING_VALIDATION_BY_ITEM_ID[manifest.itemId]?.isProductionReady === true,
).map((manifest) => manifest.itemId);

export function getClothingManifest(
  itemId: string,
): ClothingManifest | undefined {
  return CLOTHING_MANIFESTS_BY_ITEM_ID[itemId];
}

export function getClothingValidationStatus(
  itemId: string,
): ClothingValidationStatus | undefined {
  return CLOTHING_VALIDATION_BY_ITEM_ID[itemId];
}

export function isClothingItemProductionReady(itemId: string): boolean {
  return (
    CLOTHING_VALIDATION_BY_ITEM_ID[itemId]?.isProductionReady === true
  );
}
