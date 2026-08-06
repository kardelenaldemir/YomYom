import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import {
  MASCOT_OUTFITS,
  mascotImageFor,
  type MascotOutfitId,
} from '@/config/mascot';
import type { MascotStageId } from '@/domain/mascot';
import { useI18n } from '@/i18n';
import { motion, radii, useAppTheme, type AppColors } from '@/theme';

/** Nefes alma hissi veren dikey salınımın tepe genliği. */
const BOB_DISTANCE = 12;
const BOB_HALF_DURATION = 1100;
const BOB_CYCLE_DURATION = BOB_HALF_DURATION * 2;
/** El sallama, gövdenin ayak hizasından yalpalamasıyla taklit edilir. */
const WAVE_ANGLE = 5;
const WAVE_SWING_DURATION = 200 + 300 + 300 + 300 + 220;
/**
 * Sallanma, tam iki nefes döngüsünde bir tekrarlasın. Süreler birbirinin katı
 * olmazsa iki döngü sürekli faz kaydırır ve sallama kimi zaman nefesin dibine
 * denk gelip ağır görünür.
 */
const WAVE_REST_DURATION = BOB_CYCLE_DURATION * 2 - WAVE_SWING_DURATION;

const AnimatedImage = Animated.createAnimatedComponent(Image);

export interface BroccoliMascotProps {
  stage: MascotStageId;
  stageLabel: string;
  outfit?: MascotOutfitId;
  /** Hareketi tamamen kapatır; sistemin "hareketi azalt" ayarı da kapatır. */
  animate?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function BroccoliMascot({
  stage,
  stageLabel,
  outfit = 'orange-active',
  animate = true,
  style,
  testID,
}: BroccoliMascotProps) {
  const { colors } = useAppTheme();
  const { t } = useI18n();
  const styles = createStyles(colors);
  const outfitDefinition = MASCOT_OUTFITS[outfit];
  const outfitLabel =
    outfitDefinition.id === 'orange-active'
      ? t('Orange active set')
      : outfitDefinition.label;
  const prefersReducedMotion = useReducedMotion();
  const isAnimated = animate && !prefersReducedMotion;

  const bob = useSharedValue(0);
  const wave = useSharedValue(0);

  useEffect(() => {
    if (!isAnimated) {
      cancelAnimation(bob);
      cancelAnimation(wave);
      bob.value = withTiming(0, { duration: motion.standard });
      wave.value = withTiming(0, { duration: motion.standard });
      return;
    }

    bob.value = withRepeat(
      withSequence(
        withTiming(-1, {
          duration: BOB_HALF_DURATION,
          easing: Easing.inOut(Easing.quad),
        }),
        withTiming(0, {
          duration: BOB_HALF_DURATION,
          easing: Easing.inOut(Easing.quad),
        }),
      ),
      -1,
    );

    wave.value = withRepeat(
      withSequence(
        // Kısa bir hazırlık, ardından üç salınım ve yumuşak duruş.
        withTiming(-1, { duration: 200, easing: Easing.out(Easing.quad) }),
        withTiming(1, { duration: 300, easing: Easing.inOut(Easing.sin) }),
        withTiming(-1, { duration: 300, easing: Easing.inOut(Easing.sin) }),
        withTiming(1, { duration: 300, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 220, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: WAVE_REST_DURATION }),
      ),
      -1,
    );

    return () => {
      cancelAnimation(bob);
      cancelAnimation(wave);
    };
  }, [bob, isAnimated, wave]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: bob.value * BOB_DISTANCE },
      { rotateZ: `${wave.value * WAVE_ANGLE}deg` },
    ],
  }));

  return (
    <View style={[styles.frame, style]} testID={testID}>
      <AnimatedImage
        accessible
        accessibilityLabel={t('YomYom broccoli mascot, {stage}, {outfit}', {
          stage: stageLabel,
          outfit: outfitLabel,
        })}
        alt={t('YomYom broccoli mascot, {stage}', { stage: stageLabel })}
        contentFit='cover'
        priority='high'
        source={mascotImageFor(stage, outfit)}
        style={[styles.image, animatedStyle]}
        transition={motion.standard}
      />
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  frame: {
    width: '100%',
    maxWidth: 410,
    aspectRatio: 1,
    alignSelf: 'center',
    overflow: 'hidden',
    borderRadius: radii.xl,
    backgroundColor: colors.brandGreenMist,
  },
  image: {
    width: '100%',
    height: '100%',
    /**
     * Yalpalama ayak hizasından dönsün. Yedi asset'te de karakterin en alt
     * opak pikseli 1024'lük tuvalin ~876'sında, yani %85.5'inde; çerçevenin
     * dibini pivot almak dönme merkezini ayakların altına düşürüp karakteri
     * dönmek yerine yana kaydırıyordu.
     */
    transformOrigin: '50% 85.5%',
  },
});
