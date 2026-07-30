import type { ReactNode } from 'react';
import {
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import type { BodyStage, CharacterAnimationName } from '@/character';
import {
  EMPTY_EQUIPPED_ITEMS,
  normalizeEquippedItems,
  type EquippedItems,
} from '@/domain';

import { CharacterRenderer } from './CharacterRenderer';

export type YomYomLevel = 1 | 2 | 3 | 4 | 5;
export type YomYomAnimationState = CharacterAnimationName;
export type YomYomAccessory = 'auto' | 'none' | 'headband' | 'cape' | 'sunHat';
export type YomYomCharacterSize = number | 'small' | 'medium' | 'large';

export interface YomYomEvolutionStage {
  level: YomYomLevel;
  name: string;
  minimumFitness: number;
  maximumFitness: number | null;
  description: string;
}

export const YOMYOM_EVOLUTION_STAGES: readonly YomYomEvolutionStage[] = [
  { level: 1, name: 'Başlangıç YomYom', minimumFitness: 0, maximumFitness: 999, description: 'Yürüyüş yolculuğuna merakla başlayan neşeli YomYom.' },
  { level: 2, name: 'Hareketli YomYom', minimumFitness: 1_000, maximumFitness: 2_999, description: 'Yeni yürüyüş ritmini keşfeden hareketli YomYom.' },
  { level: 3, name: 'Enerjik YomYom', minimumFitness: 3_000, maximumFitness: 6_999, description: 'Adımlarından enerji alan dinamik YomYom.' },
  { level: 4, name: 'Fit YomYom', minimumFitness: 7_000, maximumFitness: 14_999, description: 'Düzenli hareketin ritmini yakalayan güçlü YomYom.' },
  { level: 5, name: 'Süper YomYom', minimumFitness: 15_000, maximumFitness: null, description: 'Sürekliliğini ışıltıyla kutlayan süper YomYom.' },
] as const;

export function getYomYomLevelForFitness(fitness: number): YomYomLevel {
  if (!Number.isFinite(fitness) || fitness < 1_000) return 1;
  if (fitness < 3_000) return 2;
  if (fitness < 7_000) return 3;
  if (fitness < 15_000) return 4;
  return 5;
}

export interface YomYomStageArtworkContext {
  level: YomYomLevel;
  state: YomYomAnimationState;
  canvasSize: number;
}

export interface YomYomCharacterProps {
  level?: YomYomLevel;
  state?: YomYomAnimationState;
  animation?: YomYomAnimationState;
  size?: YomYomCharacterSize;
  accessory?: YomYomAccessory;
  stageArtwork?: Partial<Record<YomYomLevel, ReactNode>>;
  renderOverlay?: (context: YomYomStageArtworkContext) => ReactNode;
  reducedMotion?: boolean;
  showGroundShadow?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const CHARACTER_SIZES = { small: 72, medium: 148, large: 220 } as const;
const LEVEL_BODY_STAGES: Readonly<Record<YomYomLevel, BodyStage>> = {
  1: -4,
  2: -2,
  3: 0,
  4: 3,
  5: 6,
};

function resolveSize(size: YomYomCharacterSize): number {
  return typeof size === 'number' ? size : CHARACTER_SIZES[size];
}

function resolveAccessory(accessory: YomYomAccessory, level: YomYomLevel): Exclude<YomYomAccessory, 'auto'> {
  if (accessory !== 'auto') return accessory;
  if (level >= 5) return 'sunHat';
  if (level >= 4) return 'cape';
  if (level >= 2) return 'headband';
  return 'none';
}

function equipmentForAccessory(accessory: Exclude<YomYomAccessory, 'auto'>): EquippedItems {
  const equipment = normalizeEquippedItems(EMPTY_EQUIPPED_ITEMS);
  if (accessory === 'headband') equipment.headwearId = 'accessory-running-band';
  if (accessory === 'sunHat') equipment.headwearId = 'hat-sun';
  if (accessory === 'cape') equipment.backAccessoryId = 'back-leaf-wings';
  return equipment;
}

/**
 * Compatibility façade for older screens. Every call now goes through the
 * same rig renderer as the wardrobe, so animation and attachment behaviour
 * can no longer diverge between authentication, settings and dashboard UI.
 */
export function YomYomCharacter({
  level = 1,
  state = 'idle',
  animation,
  size = 'medium',
  accessory = 'auto',
  stageArtwork,
  renderOverlay,
  reducedMotion = false,
  showGroundShadow = true,
  onPress,
  accessibilityLabel,
  style,
  testID,
}: YomYomCharacterProps) {
  const resolvedSize = resolveSize(size);
  const resolvedAnimation = animation ?? state;
  const context: YomYomStageArtworkContext = {
    level,
    state: resolvedAnimation,
    canvasSize: 220,
  };
  const customArtwork = stageArtwork?.[level];

  return (
    <View
      accessibilityLabel={accessibilityLabel ?? `${YOMYOM_EVOLUTION_STAGES[level - 1].name}, ${resolvedAnimation}`}
      accessible
      style={[styles.container, { width: resolvedSize, height: resolvedSize }, style]}>
      {showGroundShadow ? <View style={[styles.shadow, { width: resolvedSize * 0.48, bottom: resolvedSize * 0.05 }]} /> : null}
      {customArtwork ? (
        <View style={styles.customArtwork}>{customArtwork}</View>
      ) : (
        <CharacterRenderer
          animationName={resolvedAnimation}
          animationProgress={reducedMotion ? 0 : undefined}
          bodyStage={LEVEL_BODY_STAGES[level]}
          equipment={equipmentForAccessory(resolveAccessory(accessory, level))}
          onPress={onPress}
          paused={reducedMotion}
          size={resolvedSize}
          testID={testID}
        />
      )}
      {renderOverlay ? <View pointerEvents='none' style={styles.overlay}>{renderOverlay(context)}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  shadow: {
    position: 'absolute',
    height: 9,
    borderRadius: 999,
    backgroundColor: 'rgba(47,73,52,0.16)',
    transform: [{ scaleY: 0.55 }],
  },
  customArtwork: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
  },
});
