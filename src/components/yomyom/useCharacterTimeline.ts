import { useEffect, useRef, useState } from 'react';

import { getAnimationClip } from '@/character/animations';
import { BODY_STAGE_TRANSITION_DURATION_MS } from '@/character/bodyTransition';
import type { BodyStage, CharacterAnimationName } from '@/character/types';

const ANIMATION_BLEND_DURATION_MS = 180;

export interface CharacterTimelineFrame {
  progress: number;
  fromAnimation: CharacterAnimationName;
  animationBlend: number;
  fromBodyStage: BodyStage;
  bodyStageBlend: number;
}

interface CharacterTimelineOptions {
  animation: CharacterAnimationName;
  bodyStage: BodyStage;
  animationSpeed: number;
  paused: boolean;
  controlledProgress?: number;
  onAnimationComplete?: () => void;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function useCharacterTimeline({
  animation,
  bodyStage,
  animationSpeed,
  paused,
  controlledProgress,
  onAnimationComplete,
}: CharacterTimelineOptions): CharacterTimelineFrame {
  const initialProgress = clamp01(controlledProgress ?? 0);
  const targetAnimationRef = useRef(animation);
  const targetBodyStageRef = useRef(bodyStage);
  const fromAnimationRef = useRef(animation);
  const fromBodyStageRef = useRef(bodyStage);
  const progressRef = useRef(initialProgress);
  const completedRef = useRef(false);
  const animationBlendStartedAtRef = useRef(0);
  const bodyBlendStartedAtRef = useRef(0);
  const callbackRef = useRef(onAnimationComplete);

  const [frame, setFrame] = useState<CharacterTimelineFrame>({
    progress: initialProgress,
    fromAnimation: animation,
    animationBlend: 1,
    fromBodyStage: bodyStage,
    bodyStageBlend: 1,
  });

  useEffect(() => {
    callbackRef.current = onAnimationComplete;
  }, [onAnimationComplete]);

  useEffect(() => {
    const now = Date.now();
    if (targetAnimationRef.current !== animation) {
      fromAnimationRef.current = targetAnimationRef.current;
      targetAnimationRef.current = animation;
      animationBlendStartedAtRef.current = now;
      completedRef.current = false;
    }
    if (targetBodyStageRef.current !== bodyStage) {
      fromBodyStageRef.current = targetBodyStageRef.current;
      targetBodyStageRef.current = bodyStage;
      bodyBlendStartedAtRef.current = now;
    }
  }, [animation, bodyStage]);

  useEffect(() => {
    let animationFrame = 0;
    let previousTime = Date.now();
    const clip = getAnimationClip(animation);

    const tick = () => {
      const now = Date.now();
      const elapsed = Math.max(0, now - previousTime);
      previousTime = now;

      if (controlledProgress !== undefined) {
        progressRef.current = clamp01(controlledProgress);
      } else if (!paused) {
        const delta = elapsed * Math.max(0.05, animationSpeed) / clip.durationMs;
        if (clip.loop) {
          progressRef.current = (progressRef.current + delta) % 1;
        } else {
          progressRef.current = clamp01(progressRef.current + delta);
          if (progressRef.current >= 1 && !completedRef.current) {
            completedRef.current = true;
            callbackRef.current?.();
          }
        }
      }

      const animationBlend = controlledProgress !== undefined
        ? 1
        : animationBlendStartedAtRef.current === 0
          ? 1
          : clamp01((now - animationBlendStartedAtRef.current) / ANIMATION_BLEND_DURATION_MS);
      const bodyStageBlend = bodyBlendStartedAtRef.current === 0
        ? 1
        : clamp01((now - bodyBlendStartedAtRef.current) / BODY_STAGE_TRANSITION_DURATION_MS);

      const nextFrame: CharacterTimelineFrame = {
        progress: progressRef.current,
        fromAnimation: fromAnimationRef.current,
        animationBlend,
        fromBodyStage: fromBodyStageRef.current,
        bodyStageBlend,
      };
      setFrame((current) => (
        Math.abs(current.progress - nextFrame.progress) < 0.0001 &&
        current.fromAnimation === nextFrame.fromAnimation &&
        Math.abs(current.animationBlend - nextFrame.animationBlend) < 0.0001 &&
        current.fromBodyStage === nextFrame.fromBodyStage &&
        Math.abs(current.bodyStageBlend - nextFrame.bodyStageBlend) < 0.0001
          ? current
          : nextFrame
      ));

      if (animationBlend >= 1) animationBlendStartedAtRef.current = 0;
      if (bodyStageBlend >= 1) {
        bodyBlendStartedAtRef.current = 0;
        fromBodyStageRef.current = targetBodyStageRef.current;
      }
      animationFrame = requestAnimationFrame(tick);
    };

    animationFrame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animationFrame);
  }, [animation, animationSpeed, controlledProgress, paused]);

  return frame;
}
