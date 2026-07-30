import { memo, useEffect, useId, useMemo } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  Polygon,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

import {
  CHARACTER_ANIMATION_NAMES,
  getBodyRigProfile,
  interpolateRigPoses,
  resolveRigPose,
  type BodyRegion,
  type BodyStage,
  type CharacterAnimationName,
  type CharacterRenderPlan,
  type Matrix2D,
  type ResolvedBonePose,
  type RigSlotName,
} from '@/character';
import { buildCharacterRenderPlan } from '@/character/renderPlan';
import {
  CLOTHING_MANIFESTS_BY_ITEM_ID,
  CLOTHING_VALIDATION_BY_ITEM_ID,
} from '@/config/clothingCatalog';
import type {
  CharacterAnimationState,
  EquippedItems,
  StoreItem,
} from '@/domain';

import {
  FLORET_BUBBLES,
  polygonPoints,
  shade,
  smoothClosedPath,
} from './characterArt';
import { useCharacterTimeline } from './useCharacterTimeline';

export type CharacterFacing = 'left' | 'front' | 'right';
export type CharacterExpression =
  | 'neutral'
  | 'happy'
  | 'surprised'
  | 'sleepy'
  | 'tired';

export interface CharacterDebugOptions {
  bones?: boolean;
  anchors?: boolean;
  slots?: boolean;
  mesh?: boolean;
  masks?: boolean;
  drawOrder?: boolean;
  overflow?: boolean;
}

export interface CharacterRendererProps {
  bodyStage?: BodyStage;
  equipment?: Partial<EquippedItems>;
  /** Preferred API; `equipment` remains for existing screens. */
  equippedItems?: Partial<EquippedItems>;
  /** Commerce catalog is retained for backwards-compatible call sites. */
  catalog?: readonly StoreItem[];
  animation?: CharacterAnimationState;
  /** Preferred closed animation API. */
  animationName?: CharacterAnimationName;
  expression?: CharacterExpression;
  animationSpeed?: number;
  onAnimationComplete?: () => void;
  paused?: boolean;
  /** A normalized controlled timeline value used by Clothing Lab and snapshots. */
  animationProgress?: number;
  debugOptions?: CharacterDebugOptions;
  size?: number;
  zoom?: number;
  facing?: CharacterFacing;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const CANVAS_SIZE = 240;
const BODY_FILL = '#7CBE6A';
const BODY_DARK = '#3F8146';
const BODY_LIGHT = '#A9DC8E';
const OUTLINE = '#2F6B3C';
const INK = '#1F3326';

interface SceneLayer {
  key: string;
  order: number;
  node: React.ReactNode;
}

function clampBodyStage(value: number): BodyStage {
  return Math.max(-7, Math.min(7, Math.round(value))) as BodyStage;
}

function normalizeAnimation(
  animationName: CharacterAnimationName | undefined,
  animation: CharacterAnimationState | undefined,
): CharacterAnimationName {
  if (animationName) return animationName;
  const requested = animation ?? 'idle';
  return CHARACTER_ANIMATION_NAMES.includes(requested as CharacterAnimationName)
    ? requested as CharacterAnimationName
    : 'idle';
}

function matrixTransform(matrix: Matrix2D): string {
  return `matrix(${matrix.a} ${matrix.b} ${matrix.c} ${matrix.d} ${matrix.tx} ${matrix.ty})`;
}

function slotOrder(plan: CharacterRenderPlan, slot: RigSlotName, detail = 0): number {
  const index = plan.drawOrder.indexOf(slot);
  return (index < 0 ? plan.drawOrder.length : index) * 100 + detail;
}

function hidden(plan: CharacterRenderPlan, ...regions: BodyRegion[]): boolean {
  return regions.some((region) => plan.hiddenBodyRegions.includes(region));
}

/** Texture ids end in their palette role, so the colour never has to be guessed. */
function paletteColor(
  textureId: string,
  palette: CharacterRenderPlan['attachments'][number]['palette'],
): string {
  const role = textureId.split(':').pop();
  if (role === 'accent') return palette.accent;
  if (role === 'secondary') return palette.secondary;
  return palette.primary;
}

function garmentColors(
  plans: readonly (CharacterRenderPlan | undefined)[],
): readonly string[] {
  const colors = new Set<string>();
  for (const plan of plans) {
    for (const attachment of plan?.attachments ?? []) {
      colors.add(paletteColor(attachment.textureId, attachment.palette));
    }
  }
  return [...colors].sort();
}

function CharacterDefs({
  namespace,
  colors,
}: {
  namespace: string;
  colors: readonly string[];
}) {
  return (
    <Defs>
      <LinearGradient id={`${namespace}-body`} x1='0.12' y1='0' x2='0.86' y2='1'>
        <Stop offset='0' stopColor={shade(BODY_FILL, 0.2)} />
        <Stop offset='0.52' stopColor={BODY_FILL} />
        <Stop offset='1' stopColor={shade(BODY_FILL, -0.17)} />
      </LinearGradient>
      <LinearGradient id={`${namespace}-limb`} x1='0' y1='0' x2='1' y2='0.35'>
        <Stop offset='0' stopColor={shade(BODY_FILL, 0.24)} />
        <Stop offset='0.58' stopColor={BODY_FILL} />
        <Stop offset='1' stopColor={shade(BODY_FILL, -0.2)} />
      </LinearGradient>
      {/* Linear only: radial gradients take different props on native and web. */}
      <LinearGradient id={`${namespace}-head`} x1='0.16' y1='0.05' x2='0.82' y2='0.95'>
        <Stop offset='0' stopColor={shade(BODY_LIGHT, 0.24)} />
        <Stop offset='0.48' stopColor={BODY_FILL} />
        <Stop offset='1' stopColor={shade(BODY_FILL, -0.19)} />
      </LinearGradient>
      <LinearGradient id={`${namespace}-floret`} x1='0.18' y1='0.05' x2='0.8' y2='0.95'>
        <Stop offset='0' stopColor={shade(BODY_DARK, 0.34)} />
        <Stop offset='0.55' stopColor={BODY_DARK} />
        <Stop offset='1' stopColor={shade(BODY_DARK, -0.24)} />
      </LinearGradient>
      {colors.map((color, index) => (
        <LinearGradient
          id={`${namespace}-cloth-${index}`}
          key={color}
          x1='0.14'
          y1='0'
          x2='0.82'
          y2='1'>
          <Stop offset='0' stopColor={shade(color, 0.2)} />
          <Stop offset='0.55' stopColor={color} />
          <Stop offset='1' stopColor={shade(color, -0.15)} />
        </LinearGradient>
      ))}
    </Defs>
  );
}

function Capsule({
  bone,
  namespace,
  fill,
}: {
  bone: ResolvedBonePose;
  namespace: string;
  fill?: string;
}) {
  const thickness = Math.max(2, bone.thickness);
  const height = Math.max(thickness, bone.length + thickness * 0.72);
  return (
    <G transform={matrixTransform(bone.world)} opacity={bone.local.opacity}>
      <Rect
        fill={fill ?? `url(#${namespace}-limb)`}
        height={height}
        rx={thickness / 2}
        stroke={OUTLINE}
        strokeWidth={1.7}
        width={thickness}
        x={-thickness / 2}
        y={-thickness * 0.36}
      />
      <Rect
        fill='#FFFFFF'
        height={height * 0.62}
        opacity={0.16}
        rx={thickness * 0.16}
        width={thickness * 0.3}
        x={-thickness * 0.34}
        y={-thickness * 0.18}
      />
    </G>
  );
}

function Foot({ bone, namespace }: { bone: ResolvedBonePose; namespace: string }) {
  const thickness = Math.max(5, bone.thickness * 1.28);
  return (
    <G transform={matrixTransform(bone.world)} opacity={bone.local.opacity}>
      <Rect
        fill={`url(#${namespace}-limb)`}
        height={bone.length}
        rx={thickness / 2}
        stroke={OUTLINE}
        strokeWidth={1.7}
        width={thickness}
        x={-thickness / 2}
        y={0}
      />
    </G>
  );
}

function Hand({ bone, namespace }: { bone: ResolvedBonePose; namespace: string }) {
  const radius = Math.max(5, bone.thickness * 0.62);
  return (
    <G transform={matrixTransform(bone.world)} opacity={bone.local.opacity}>
      <Ellipse
        cx={0}
        cy={bone.length * 0.52}
        fill={`url(#${namespace}-head)`}
        rx={radius}
        ry={radius * 1.05}
        stroke={OUTLINE}
        strokeWidth={1.6}
      />
      <Circle
        cx={-radius * 0.3}
        cy={bone.length * 0.52 - radius * 0.34}
        fill='#FFFFFF'
        opacity={0.24}
        r={radius * 0.34}
      />
    </G>
  );
}

function Torso({ plan, namespace }: { plan: CharacterRenderPlan; namespace: string }) {
  const profile = getBodyRigProfile(plan.bodyStage);
  const torso = plan.pose.bones.torso;
  const pelvis = plan.pose.bones.pelvis;
  const bounds = profile.regions.torso.bounds;
  const radius = Math.min(bounds.width, bounds.height) * 0.44;
  return (
    <>
      <G transform={matrixTransform(pelvis.world)} opacity={pelvis.local.opacity}>
        <Ellipse
          cx={0}
          cy={0}
          fill={`url(#${namespace}-body)`}
          rx={profile.shape.hipWidth * 0.48}
          ry={profile.shape.torsoHeight * 0.2}
          stroke={OUTLINE}
          strokeWidth={1.7}
        />
      </G>
      <G transform={matrixTransform(torso.world)} opacity={torso.local.opacity}>
        <Rect
          fill={`url(#${namespace}-body)`}
          height={bounds.height}
          rx={radius}
          stroke={OUTLINE}
          strokeWidth={1.8}
          width={bounds.width}
          x={bounds.x}
          y={bounds.y}
        />
        <Ellipse
          cx={bounds.x + bounds.width * 0.32}
          cy={bounds.y + bounds.height * 0.3}
          fill='#FFFFFF'
          opacity={0.17}
          rx={bounds.width * 0.22}
          ry={bounds.height * 0.24}
        />
        <Ellipse
          cx={bounds.x + bounds.width * 0.5}
          cy={bounds.y + bounds.height * 0.92}
          fill={BODY_DARK}
          opacity={0.12}
          rx={bounds.width * 0.36}
          ry={bounds.height * 0.14}
        />
      </G>
    </>
  );
}

function Floret({
  x,
  y,
  radius,
  namespace,
}: {
  x: number;
  y: number;
  radius: number;
  namespace: string;
}) {
  return (
    <G>
      <Circle
        cx={x}
        cy={y}
        fill={`url(#${namespace}-floret)`}
        r={radius}
        stroke={shade(BODY_DARK, -0.3)}
        strokeWidth={1.3}
      />
      {FLORET_BUBBLES.map((bubble, index) => (
        <Circle
          cx={x + bubble.x * radius}
          cy={y + bubble.y * radius}
          fill={shade(BODY_DARK, 0.16 + bubble.tint)}
          key={`bubble-${index}`}
          opacity={0.92}
          r={bubble.r * radius * 0.62}
        />
      ))}
      <Circle
        cx={x - radius * 0.34}
        cy={y - radius * 0.42}
        fill='#FFFFFF'
        opacity={0.3}
        r={radius * 0.26}
      />
    </G>
  );
}

function Crown({
  branch,
  sideY,
  centerY,
  headHeight,
  namespace,
}: {
  branch: number;
  sideY: number;
  centerY: number;
  headHeight: number;
  namespace: string;
}) {
  const stemTop = -headHeight * 0.36;
  return (
    <G>
      <Path
        d={`M -4 ${stemTop} Q ${-branch * 0.55} ${stemTop + (sideY - stemTop) * 0.4} ${-branch} ${sideY}`}
        fill='none'
        stroke={shade(BODY_DARK, -0.12)}
        strokeLinecap='round'
        strokeWidth={8}
      />
      <Path
        d={`M 4 ${stemTop} Q ${branch * 0.55} ${stemTop + (sideY - stemTop) * 0.4} ${branch} ${sideY}`}
        fill='none'
        stroke={shade(BODY_DARK, -0.12)}
        strokeLinecap='round'
        strokeWidth={8}
      />
      <Line
        stroke={shade(BODY_DARK, -0.12)}
        strokeLinecap='round'
        strokeWidth={9}
        x1={0}
        x2={0}
        y1={stemTop}
        y2={centerY}
      />
      <Floret namespace={namespace} radius={13} x={-branch} y={sideY} />
      <Floret namespace={namespace} radius={13} x={branch} y={sideY} />
      <Floret namespace={namespace} radius={15.5} x={0} y={centerY} />
    </G>
  );
}

function Face({
  width,
  height,
  expression,
  animationName,
}: {
  width: number;
  height: number;
  expression: CharacterExpression;
  animationName: CharacterAnimationName;
}) {
  const eyesClosed = expression === 'sleepy' || animationName === 'sleeping';
  const surprised = expression === 'surprised' || animationName === 'surprised';
  const happy = expression === 'happy'
    || ['happy', 'celebrating', 'dancing'].includes(animationName);
  const tired = expression === 'tired' || animationName === 'tired';

  const eyeX = width * 0.19;
  const eyeY = -3.5;
  const eyeRx = surprised ? 4.3 : 3.7;
  const eyeRy = surprised ? 5.6 : tired ? 2.6 : 4.8;
  const mouthY = height * 0.19;
  const blushOpacity = happy ? 0.44 : 0.2;

  return (
    <G>
      <Ellipse
        cx={-width * 0.32}
        cy={height * 0.12}
        fill='#E98B7C'
        opacity={blushOpacity}
        rx={4.6}
        ry={3.2}
      />
      <Ellipse
        cx={width * 0.32}
        cy={height * 0.12}
        fill='#E98B7C'
        opacity={blushOpacity}
        rx={4.6}
        ry={3.2}
      />

      {eyesClosed ? (
        <>
          <Path
            d={`M ${-eyeX - 4} ${eyeY} Q ${-eyeX} ${eyeY + 4} ${-eyeX + 4} ${eyeY}`}
            fill='none'
            stroke={INK}
            strokeLinecap='round'
            strokeWidth={2.2}
          />
          <Path
            d={`M ${eyeX - 4} ${eyeY} Q ${eyeX} ${eyeY + 4} ${eyeX + 4} ${eyeY}`}
            fill='none'
            stroke={INK}
            strokeLinecap='round'
            strokeWidth={2.2}
          />
        </>
      ) : (
        <>
          <Ellipse cx={-eyeX} cy={eyeY} fill={INK} rx={eyeRx} ry={eyeRy} />
          <Ellipse cx={eyeX} cy={eyeY} fill={INK} rx={eyeRx} ry={eyeRy} />
          <Circle
            cx={-eyeX - eyeRx * 0.32}
            cy={eyeY - eyeRy * 0.36}
            fill='#FFFFFF'
            opacity={0.95}
            r={eyeRx * 0.42}
          />
          <Circle
            cx={eyeX - eyeRx * 0.32}
            cy={eyeY - eyeRy * 0.36}
            fill='#FFFFFF'
            opacity={0.95}
            r={eyeRx * 0.42}
          />
          <Circle
            cx={-eyeX + eyeRx * 0.36}
            cy={eyeY + eyeRy * 0.34}
            fill='#FFFFFF'
            opacity={0.5}
            r={eyeRx * 0.2}
          />
          <Circle
            cx={eyeX + eyeRx * 0.36}
            cy={eyeY + eyeRy * 0.34}
            fill='#FFFFFF'
            opacity={0.5}
            r={eyeRx * 0.2}
          />
          {tired ? (
            <>
              <Path
                d={`M ${-eyeX - 5} ${eyeY - 5} Q ${-eyeX} ${eyeY - 7.5} ${-eyeX + 5} ${eyeY - 5.5}`}
                fill='none'
                stroke={INK}
                strokeLinecap='round'
                strokeWidth={1.6}
              />
              <Path
                d={`M ${eyeX - 5} ${eyeY - 5.5} Q ${eyeX} ${eyeY - 7.5} ${eyeX + 5} ${eyeY - 5}`}
                fill='none'
                stroke={INK}
                strokeLinecap='round'
                strokeWidth={1.6}
              />
            </>
          ) : null}
        </>
      )}

      {surprised ? (
        <Ellipse cx={0} cy={mouthY} fill='#2F5B3A' rx={4.8} ry={6.2} />
      ) : (
        <Path
          d={happy
            ? `M -8.5 ${mouthY - 1} Q 0 ${mouthY + 6.5} 8.5 ${mouthY - 1}`
            : tired
              ? `M -6 ${mouthY + 1.5} Q 0 ${mouthY - 1.5} 6 ${mouthY + 1.5}`
              : `M -7 ${mouthY} Q 0 ${mouthY + 4} 7 ${mouthY}`}
          fill='none'
          stroke='#2F5B3A'
          strokeLinecap='round'
          strokeWidth={2.4}
        />
      )}
    </G>
  );
}

function HeadAndCrown({
  plan,
  expression,
  namespace,
}: {
  plan: CharacterRenderPlan;
  expression: CharacterExpression;
  namespace: string;
}) {
  const profile = getBodyRigProfile(plan.bodyStage);
  const head = plan.pose.bones.head;
  const width = profile.shape.headWidth;
  const height = profile.shape.headHeight;
  const fitProgress = (plan.bodyStage + 7) / 14;
  const branch = 19 + fitProgress * 20;
  const sideY = -height * 0.64 + fitProgress * 7;
  const centerY = -height * 0.74;

  return (
    <G transform={matrixTransform(head.world)} opacity={head.local.opacity}>
      {/* Drawn first so the stems read as growing from behind the head. */}
      <Crown
        branch={branch}
        centerY={centerY}
        headHeight={height}
        namespace={namespace}
        sideY={sideY}
      />
      <Ellipse
        cx={0}
        cy={0}
        fill={`url(#${namespace}-head)`}
        rx={width / 2}
        ry={height / 2}
        stroke={OUTLINE}
        strokeWidth={1.9}
      />
      <Ellipse
        cx={-width * 0.16}
        cy={-height * 0.26}
        fill='#FFFFFF'
        opacity={0.2}
        rx={width * 0.22}
        ry={height * 0.15}
      />
      <Face
        animationName={plan.animationName}
        expression={expression}
        height={height}
        width={width}
      />
    </G>
  );
}

/** Two stacked ellipses stand in for a blur, which SVG filters cannot portably do here. */
function ContactShadow({ plan }: { plan: CharacterRenderPlan }) {
  const profile = getBodyRigProfile(plan.bodyStage);
  const { footLeft, footRight } = plan.pose.bones;
  const groundY = Math.max(footLeft.world.ty, footRight.world.ty)
    + Math.max(footLeft.length, footRight.length)
    + 3;
  const centerX = (footLeft.world.tx + footRight.world.tx) / 2;
  const spread = Math.abs(footLeft.world.tx - footRight.world.tx);
  const width = Math.max(20, profile.shape.hipWidth * 0.8 + spread * 0.45);

  return (
    <G>
      <Ellipse
        cx={centerX}
        cy={groundY}
        fill='#2F4934'
        opacity={0.09}
        rx={width}
        ry={Math.max(5, width * 0.22)}
      />
      <Ellipse
        cx={centerX}
        cy={groundY}
        fill='#2F4934'
        opacity={0.15}
        rx={width * 0.64}
        ry={Math.max(3.4, width * 0.145)}
      />
    </G>
  );
}

function ClothingAttachmentLayer({
  attachment,
  namespace,
  gradientIdByColor,
  debugMesh,
}: {
  attachment: CharacterRenderPlan['attachments'][number];
  namespace: string;
  gradientIdByColor: ReadonlyMap<string, string>;
  debugMesh: boolean;
}) {
  const color = paletteColor(attachment.textureId, attachment.palette);
  const gradientId = gradientIdByColor.get(color);
  const outline = attachment.outline;

  return (
    <G opacity={attachment.attachment.defaultTransform.opacity}>
      {outline.length >= 3 ? (
        <Path
          d={smoothClosedPath(outline)}
          fill={gradientId ? `url(#${gradientId})` : color}
          stroke={shade(color, -0.34)}
          strokeLinejoin='round'
          strokeWidth={1.4}
        />
      ) : null}
      {debugMesh ? attachment.triangles.map((triangle, index) => (
        <Polygon
          fill='transparent'
          key={`${attachment.itemId}-${attachment.attachment.id}-wire-${index}`}
          points={polygonPoints(triangle.points)}
          stroke='#F15B8A'
          strokeWidth={0.7}
        />
      )) : null}
      {debugMesh ? attachment.vertices.map((vertex, index) => (
        <Circle
          cx={vertex.x}
          cy={vertex.y}
          fill='#FFF'
          key={`${attachment.itemId}-${attachment.attachment.id}-vertex-${index}`}
          r={1.7}
          stroke='#D9266F'
          strokeWidth={0.8}
        />
      )) : null}
    </G>
  );
}

function bodyLayers(
  plan: CharacterRenderPlan,
  expression: CharacterExpression,
  namespace: string,
): SceneLayer[] {
  const bones = plan.pose.bones;
  const layers: SceneLayer[] = [];
  const push = (key: string, order: number, node: React.ReactNode) => layers.push({ key, order, node });

  if (!hidden(plan, 'tail')) push('body-tail', slotOrder(plan, 'tailAccessory', -20), <Capsule bone={bones.tail} fill={BODY_DARK} namespace={namespace} />);
  if (!hidden(plan, 'upperLegLeft')) push('body-upper-leg-left', slotOrder(plan, 'bodyBase', 5), <Capsule bone={bones.upperLegLeft} namespace={namespace} />);
  if (!hidden(plan, 'upperLegRight')) push('body-upper-leg-right', slotOrder(plan, 'bodyBase', 6), <Capsule bone={bones.upperLegRight} namespace={namespace} />);
  if (!hidden(plan, 'lowerLegLeft')) push('body-lower-leg-left', slotOrder(plan, 'bodyBase', 7), <Capsule bone={bones.lowerLegLeft} namespace={namespace} />);
  if (!hidden(plan, 'lowerLegRight')) push('body-lower-leg-right', slotOrder(plan, 'bodyBase', 8), <Capsule bone={bones.lowerLegRight} namespace={namespace} />);
  if (!hidden(plan, 'footLeft', 'feet')) push('body-foot-left', slotOrder(plan, 'shoesBack', -10), <Foot bone={bones.footLeft} namespace={namespace} />);
  if (!hidden(plan, 'footRight', 'feet')) push('body-foot-right', slotOrder(plan, 'shoesBack', -9), <Foot bone={bones.footRight} namespace={namespace} />);
  if (!hidden(plan, 'torso', 'pelvis')) push('body-torso', slotOrder(plan, 'bodyBase', 20), <Torso namespace={namespace} plan={plan} />);
  if (!hidden(plan, 'upperArmLeft')) push('body-upper-arm-left', slotOrder(plan, 'leftArmBack', -10), <Capsule bone={bones.upperArmLeft} namespace={namespace} />);
  if (!hidden(plan, 'lowerArmLeft')) push('body-lower-arm-left', slotOrder(plan, 'leftArmBack', -9), <Capsule bone={bones.lowerArmLeft} namespace={namespace} />);
  if (!hidden(plan, 'upperArmRight')) push('body-upper-arm-right', slotOrder(plan, 'rightArmBack', -10), <Capsule bone={bones.upperArmRight} namespace={namespace} />);
  if (!hidden(plan, 'lowerArmRight')) push('body-lower-arm-right', slotOrder(plan, 'rightArmBack', -9), <Capsule bone={bones.lowerArmRight} namespace={namespace} />);
  if (!hidden(plan, 'handLeft')) push('body-hand-left', slotOrder(plan, 'leftHandAccessory', -10), <Hand bone={bones.handLeft} namespace={namespace} />);
  if (!hidden(plan, 'handRight')) push('body-hand-right', slotOrder(plan, 'rightHandAccessory', -10), <Hand bone={bones.handRight} namespace={namespace} />);
  if (!hidden(plan, 'neck')) push('body-neck', slotOrder(plan, 'hairBack', -30), <Capsule bone={bones.neck} namespace={namespace} />);
  if (!hidden(plan, 'head', 'face')) push('body-head', slotOrder(plan, 'hairBack', -20), <HeadAndCrown expression={expression} namespace={namespace} plan={plan} />);
  return layers;
}

function DebugOverlay({ plan, options }: { plan: CharacterRenderPlan; options: CharacterDebugOptions }) {
  const profile = getBodyRigProfile(plan.bodyStage);
  const hiddenSet = new Set(plan.hiddenBodyRegions);
  return (
    <G pointerEvents='none'>
      {options.masks ? Object.values(profile.regions).filter((region) => hiddenSet.has(region.region)).map((region) => (
        <G key={`mask-${region.region}`} transform={matrixTransform(plan.pose.bones[region.bone].world)}>
          <Rect
            fill='rgba(240,71,92,0.16)'
            height={region.bounds.height}
            stroke='#F0475C'
            strokeDasharray='3 2'
            strokeWidth={0.9}
            width={region.bounds.width}
            x={region.bounds.x}
            y={region.bounds.y}
          />
        </G>
      )) : null}
      {options.slots ? plan.attachments.map((attachment) => (
        <G key={`slot-${attachment.itemId}-${attachment.attachment.id}`}>
          <Rect
            fill='rgba(72,112,218,0.06)'
            height={attachment.bounds.height}
            stroke='#486FDA'
            strokeDasharray='4 2'
            strokeWidth={0.8}
            width={attachment.bounds.width}
            x={attachment.bounds.x}
            y={attachment.bounds.y}
          />
          <SvgText fill='#294B9C' fontSize={5.5} x={attachment.bounds.x} y={attachment.bounds.y - 2}>{attachment.slotName}</SvgText>
        </G>
      )) : null}
      {options.bones ? Object.values(plan.pose.bones).map((bone) => {
        const endX = bone.world.a * 0 + bone.world.c * bone.length + bone.world.tx;
        const endY = bone.world.b * 0 + bone.world.d * bone.length + bone.world.ty;
        return (
          <G key={`bone-${bone.name}`}>
            <Line x1={bone.world.tx} y1={bone.world.ty} x2={endX} y2={endY} stroke='#20A6B7' strokeWidth={1.2} />
            <Circle cx={bone.world.tx} cy={bone.world.ty} fill='#FFF' r={2.1} stroke='#087A89' strokeWidth={0.9} />
            <SvgText fill='#075967' fontSize={4.8} x={bone.world.tx + 2.8} y={bone.world.ty - 2}>{bone.name}</SvgText>
          </G>
        );
      }) : null}
      {options.anchors ? Object.values(plan.pose.anchors).map((anchor) => (
        <G key={`anchor-${anchor.name}`}>
          <Line x1={anchor.x - 3} y1={anchor.y} x2={anchor.x + 3} y2={anchor.y} stroke='#F4A12E' strokeWidth={0.9} />
          <Line x1={anchor.x} y1={anchor.y - 3} x2={anchor.x} y2={anchor.y + 3} stroke='#F4A12E' strokeWidth={0.9} />
          <Circle cx={anchor.x} cy={anchor.y} fill='transparent' r={3.2} stroke='#CE7411' strokeWidth={0.8} />
          <SvgText fill='#95510B' fontSize={4.5} x={anchor.x + 3.5} y={anchor.y + 4}>{anchor.name}</SvgText>
        </G>
      )) : null}
      {options.drawOrder ? plan.attachments.slice(0, 8).map((attachment, index) => (
        <SvgText fill='#27332A' fontSize={4.8} key={`order-${attachment.itemId}-${attachment.attachment.id}`} x={4} y={8 + index * 6}>
          {`${attachment.layerOrder} ${attachment.slotName}/${attachment.attachment.id}`}
        </SvgText>
      )) : null}
      {options.overflow ? <Rect fill='transparent' height={CANVAS_SIZE - 2} stroke='#E0354F' strokeDasharray='5 3' strokeWidth={1} width={CANVAS_SIZE - 2} x={1} y={1} /> : null}
    </G>
  );
}

const RigScene = memo(function RigScene({
  plan,
  expression,
  debugOptions,
  namespace,
  gradientIdByColor,
}: {
  plan: CharacterRenderPlan;
  expression: CharacterExpression;
  debugOptions: CharacterDebugOptions;
  namespace: string;
  gradientIdByColor: ReadonlyMap<string, string>;
}) {
  const layers: SceneLayer[] = [
    ...bodyLayers(plan, expression, namespace),
    ...plan.attachments.map((attachment) => ({
      key: `clothing-${attachment.itemId}-${attachment.attachment.id}`,
      order: attachment.layerOrder,
      node: (
        <ClothingAttachmentLayer
          attachment={attachment}
          debugMesh={Boolean(debugOptions.mesh)}
          gradientIdByColor={gradientIdByColor}
          namespace={namespace}
        />
      ),
    })),
  ].sort((left, right) => left.order - right.order || left.key.localeCompare(right.key));

  return (
    <>
      <ContactShadow plan={plan} />
      {layers.map((layer) => <G key={layer.key}>{layer.node}</G>)}
      <DebugOverlay options={debugOptions} plan={plan} />
    </>
  );
});

function manifestsForRuntime(): Readonly<Record<string, typeof CLOTHING_MANIFESTS_BY_ITEM_ID[string]>> {
  if (__DEV__) return CLOTHING_MANIFESTS_BY_ITEM_ID;
  return Object.fromEntries(Object.entries(CLOTHING_MANIFESTS_BY_ITEM_ID).filter(
    ([itemId]) => CLOTHING_VALIDATION_BY_ITEM_ID[itemId]?.isProductionReady,
  ));
}

export function CharacterRenderer({
  bodyStage = 0,
  equipment,
  equippedItems,
  animation = 'idle',
  animationName,
  expression = 'neutral',
  animationSpeed = 1,
  onAnimationComplete,
  paused = false,
  animationProgress,
  debugOptions = {},
  size = 220,
  zoom = 1,
  facing = 'front',
  onPress,
  style,
  testID,
}: CharacterRendererProps) {
  const safeStage = clampBodyStage(bodyStage);
  const safeAnimation = normalizeAnimation(animationName, animation);
  const manifestsById = useMemo(() => manifestsForRuntime(), []);
  // Paint-server ids are document-global on web, so each instance needs its own
  // prefix; useId's separators are not valid inside url(#...).
  const namespace = `yy${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const timeline = useCharacterTimeline({
    animation: safeAnimation,
    bodyStage: safeStage,
    animationSpeed,
    paused,
    controlledProgress: animationProgress,
    onAnimationComplete,
  });
  const activeEquipment = equippedItems ?? equipment;

  const makePlan = (stage: BodyStage): CharacterRenderPlan => {
    const bodyProfile = getBodyRigProfile(stage);
    const previousPose = resolveRigPose(bodyProfile, timeline.fromAnimation, timeline.progress);
    const currentPose = resolveRigPose(bodyProfile, safeAnimation, timeline.progress);
    const pose = interpolateRigPoses(previousPose, currentPose, timeline.animationBlend);
    return buildCharacterRenderPlan({
      bodyStage: stage,
      animationName: safeAnimation,
      progress: timeline.progress,
      equipment: activeEquipment,
      manifestsById,
      poseOverride: pose,
    });
  };

  const targetPlan = makePlan(safeStage);
  const previousPlan = timeline.bodyStageBlend < 1 && timeline.fromBodyStage !== safeStage
    ? makePlan(timeline.fromBodyStage)
    : undefined;
  const renderErrors = targetPlan.errors.join('\n');

  const clothColors = garmentColors([targetPlan, previousPlan]);
  const gradientIdByColor = new Map<string, string>(
    clothColors.map((color, index) => [color, `${namespace}-cloth-${index}`]),
  );

  useEffect(() => {
    if (__DEV__ && renderErrors) {
      console.warn(`Character rig render plan:\n${renderErrors}`);
    }
  }, [renderErrors]);

  const safeZoom = Math.max(0.75, Math.min(1.4, zoom));
  const content = (
    <Svg
      accessibilityLabel={`YomYom, beden ${safeStage}, ${safeAnimation} animasyonu`}
      height={size}
      testID={testID}
      viewBox={`0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}`}
      width={size}>
      <CharacterDefs colors={clothColors} namespace={namespace} />
      <Rect fill='transparent' height={CANVAS_SIZE} width={CANVAS_SIZE} />
      <G transform={`translate(${CANVAS_SIZE / 2} ${CANVAS_SIZE / 2}) scale(${safeZoom}) translate(${-CANVAS_SIZE / 2} ${-CANVAS_SIZE / 2})`}>
        <G transform={facing === 'left' ? `translate(${CANVAS_SIZE} 0) scale(-1 1)` : undefined}>
          {previousPlan ? (
            <G opacity={1 - timeline.bodyStageBlend}>
              <RigScene
                debugOptions={debugOptions}
                expression={expression}
                gradientIdByColor={gradientIdByColor}
                namespace={namespace}
                plan={previousPlan}
              />
            </G>
          ) : null}
          <G opacity={previousPlan ? timeline.bodyStageBlend : 1}>
            <RigScene
              debugOptions={debugOptions}
              expression={expression}
              gradientIdByColor={gradientIdByColor}
              namespace={namespace}
              plan={targetPlan}
            />
          </G>
        </G>
      </G>
    </Svg>
  );

  if (onPress) {
    return (
      <Pressable accessibilityRole='button' onPress={onPress} style={[styles.container, { width: size, height: size }, style]}>
        {content}
      </Pressable>
    );
  }
  return <View style={[styles.container, { width: size, height: size }, style]}>{content}</View>;
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
    backgroundColor: 'transparent',
  },
});
