import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import {
  CHARACTER_FEED_HAPPINESS_GAIN,
  CHARACTER_MAX_HAPPINESS,
  STORE_STORAGE_VERSION,
} from '../config/game';
import type {
  Character,
  CharacterAnimationState,
  DailyBodyProgress,
  DailyStepRecord,
  EquippedItems,
  ISODateKey,
} from '../domain/models';
import { addDays, toDateKey } from '../domain/date';
import { clampBodyStage, processClosedBodyProgress } from '../domain/bodyProgression';
import { EMPTY_EQUIPPED_ITEMS, normalizeEquippedItems } from '../domain/equipment';
import {
  getEvolutionForFitnessPoints,
  toNonNegativeInteger,
} from '../domain/progression';
import { createStorageName, yomyomStorage } from './persist';
import { useRewardStore } from './rewardStore';
import { saveCharacterSnapshot } from '../services/characterSync';
import type { CharacterProfileDocument } from '../services/characterSync';

function syncCharacterState(state: CharacterStore): void {
  if (!state.character) return;
  void saveCharacterSnapshot(state.character, state.dailyBodyProgress).catch(() => {
    // Local persistence remains authoritative while an optional remote sync is offline.
  });
}

const emptyEquipment: EquippedItems = EMPTY_EQUIPPED_ITEMS;

function normalizeCharacter(character: Character): Character {
  const equipment = normalizeEquippedItems(
    character.equippedItems ?? character.appearance,
  );
  return {
    ...character,
    bodyStage: clampBodyStage(character.bodyStage ?? 0),
    minimumBodyStage: -7,
    maximumBodyStage: 7,
    consecutiveGoalCompletedDays: character.consecutiveGoalCompletedDays ?? 0,
    consecutiveGoalMissedDays: character.consecutiveGoalMissedDays ?? 0,
    lastBodyUpdateDate: character.lastBodyUpdateDate ?? null,
    lastGoalCompleted: character.lastGoalCompleted ?? null,
    equippedItems: equipment,
    appearance: {
      ...character.appearance,
      outfitId: equipment.fullBodyId ?? undefined,
      hatId: equipment.headwearId ?? undefined,
      shoesId: equipment.shoesId ?? undefined,
      accessoryIds: equipment.accessoryIds ?? [],
      roomDecorationIds: equipment.roomDecorationIds ?? [],
    },
  };
}

function buildCharacter(
  userId: string,
  name: string,
  fitnessPoints: number = 0,
): Character {
  const now = new Date().toISOString();
  const evolution = getEvolutionForFitnessPoints(fitnessPoints);
  return {
    id: `character:${userId}`,
    userId,
    name: name.trim() || 'YomYom',
    fitnessPoints,
    level: evolution.level,
    happiness: 70,
    bodyStage: 0,
    minimumBodyStage: -7,
    maximumBodyStage: 7,
    consecutiveGoalCompletedDays: 0,
    consecutiveGoalMissedDays: 0,
    lastBodyUpdateDate: null,
    lastGoalCompleted: null,
    equippedItems: emptyEquipment,
    appearance: {
      evolutionStage: evolution.stage,
      bodyAssetKey: evolution.assetKey,
      skinTone: 'broccoli-green',
      accessoryIds: [],
      roomDecorationIds: [],
    },
    evolution,
    animation: 'idle',
    unlockedAnimationIds: ['idle', 'walking', 'happy'],
    createdAt: now,
    updatedAt: now,
  };
}

export interface CharacterStore {
  character: Character | null;
  fitnessPoints: number;
  level: number;
  animation: CharacterAnimationState;
  dailyBodyProgress: DailyBodyProgress[];
  lastBodyMessage: string | null;
  hasHydrated: boolean;
  createCharacter: (userId: string, name?: string) => Character;
  setCharacter: (character: Character | null) => void;
  setAnimation: (animation: CharacterAnimationState) => void;
  addFitnessPoints: (points: number) => number;
  applyFitnessSnapshot: (points: number) => number;
  processClosedDays: (
    records: readonly DailyStepRecord[],
    currentDate?: ISODateKey,
    processedAt?: string,
  ) => DailyBodyProgress[];
  setEquipment: (equipment: EquippedItems) => void;
  hydrateSyncedProfile: (
    profile: CharacterProfileDocument,
    progress: readonly DailyBodyProgress[],
  ) => void;
  setAppearance: (equipment: EquippedItems) => void;
  unlockAnimation: (animationId: string) => void;
  feedBroccoli: (amount?: number) => boolean;
  reset: () => void;
  setHasHydrated: (value: boolean) => void;
}

const initialCharacterState = {
  character: null,
  fitnessPoints: 0,
  level: 1,
  animation: 'idle' as CharacterAnimationState,
  dailyBodyProgress: [] as DailyBodyProgress[],
  lastBodyMessage: null as string | null,
};

export const useCharacterStore = create<CharacterStore>()(
  persist(
    (set, get) => ({
      ...initialCharacterState,
      hasHydrated: false,
      createCharacter: (userId, name = 'YomYom') => {
        const character = buildCharacter(userId, name, get().fitnessPoints);
        set({
          character,
          fitnessPoints: character.fitnessPoints,
          level: character.level,
          animation: character.animation,
        });
        syncCharacterState(get());
        return character;
      },
      setCharacter: (character) =>
        set(
          character
            ? {
                character: normalizeCharacter(character),
                fitnessPoints: character.fitnessPoints,
                level: character.level,
                animation: character.animation,
              }
            : initialCharacterState,
        ),
      setAnimation: (animation) =>
        set((state) => ({
          animation,
          character: state.character
            ? {
                ...state.character,
                animation,
                updatedAt: new Date().toISOString(),
              }
            : null,
        })),
      addFitnessPoints: (points) => {
        const state = get();
        const nextPoints =
          state.fitnessPoints + toNonNegativeInteger(points);
        const evolution = getEvolutionForFitnessPoints(nextPoints);
        const didLevelUp = evolution.level > state.level;
        const animation: CharacterAnimationState = didLevelUp
          ? 'transforming'
          : state.animation;
        set({
          fitnessPoints: nextPoints,
          level: Math.max(state.level, evolution.level),
          animation,
          character: state.character
            ? {
                ...state.character,
                fitnessPoints: nextPoints,
                level: Math.max(state.character.level, evolution.level),
                evolution:
                  evolution.level >= state.character.evolution.level
                    ? {
                        ...evolution,
                        unlockedAt: didLevelUp
                          ? new Date().toISOString()
                          : state.character.evolution.unlockedAt,
                      }
                    : state.character.evolution,
                appearance: {
                  ...state.character.appearance,
                  evolutionStage:
                    evolution.level >= state.character.evolution.level
                      ? evolution.stage
                      : state.character.appearance.evolutionStage,
                  bodyAssetKey:
                    evolution.level >= state.character.evolution.level
                      ? evolution.assetKey
                      : state.character.appearance.bodyAssetKey,
                },
                animation,
                updatedAt: new Date().toISOString(),
              }
            : null,
        });
        return nextPoints;
      },
      applyFitnessSnapshot: (points) => {
        const state = get();
        const safePoints = toNonNegativeInteger(points);
        if (safePoints <= state.fitnessPoints) {
          return state.fitnessPoints;
        }
        return get().addFitnessPoints(safePoints - state.fitnessPoints);
      },
      processClosedDays: (
        records,
        currentDate = toDateKey(),
        processedAt = new Date().toISOString(),
      ) => {
        const state = get();
        if (!state.character) return [];
        const character = normalizeCharacter(state.character);
        const startDate = character.lastBodyUpdateDate
          ? addDays(character.lastBodyUpdateDate, 1)
          : toDateKey(new Date(character.createdAt));
        const result = processClosedBodyProgress({
          userId: character.userId,
          startDate,
          currentDate,
          currentBodyStage: character.bodyStage,
          consecutiveGoalCompletedDays: character.consecutiveGoalCompletedDays,
          consecutiveGoalMissedDays: character.consecutiveGoalMissedDays,
          records,
          existingProgress: state.dailyBodyProgress,
          processedAt,
        });
        if (result.newProgress.length === 0) return [];
        const latest = result.newProgress[result.newProgress.length - 1];
        const didTransform = latest.newBodyStage !== latest.previousBodyStage;
        const animation: CharacterAnimationState = didTransform
          ? 'transforming'
          : state.animation;
        set({
          character: {
            ...character,
            bodyStage: result.bodyStage,
            consecutiveGoalCompletedDays: result.consecutiveGoalCompletedDays,
            consecutiveGoalMissedDays: result.consecutiveGoalMissedDays,
            lastBodyUpdateDate: result.lastBodyUpdateDate ?? character.lastBodyUpdateDate,
            lastGoalCompleted:
              result.lastGoalCompleted ?? character.lastGoalCompleted,
            animation,
            updatedAt: processedAt,
          },
          animation,
          dailyBodyProgress: [...state.dailyBodyProgress, ...result.newProgress],
          lastBodyMessage: latest.message,
        });
        syncCharacterState(get());
        return result.newProgress;
      },
      setEquipment: (equipment) => {
        const normalized = normalizeEquippedItems(equipment);
        set((state) => ({
          character: state.character
            ? normalizeCharacter({
                ...state.character,
                equippedItems: normalized,
                updatedAt: new Date().toISOString(),
              })
            : null,
        }));
        syncCharacterState(get());
      },
      hydrateSyncedProfile: (profile, progress) => {
        const state = get();
        if (!state.character || profile.userId !== state.character.userId) return;
        if (profile.updatedAt <= state.character.updatedAt) return;
        const byId = new Map(
          [...state.dailyBodyProgress, ...progress].map((item) => [item.id, item]),
        );
        const character = normalizeCharacter({
          ...state.character,
          ...profile,
          equippedItems: normalizeEquippedItems(profile.equippedItems),
        });
        set({
          character,
          fitnessPoints: character.fitnessPoints,
          level: character.level,
          animation: character.animation,
          dailyBodyProgress: [...byId.values()].sort((left, right) => left.date.localeCompare(right.date)),
        });
      },
      setAppearance: (equipment) =>
        get().setEquipment(equipment),
      unlockAnimation: (animationId) =>
        set((state) => {
          if (
            !state.character ||
            state.character.unlockedAnimationIds.includes(animationId)
          ) {
            return state;
          }
          return {
            character: {
              ...state.character,
              unlockedAnimationIds: [
                ...state.character.unlockedAnimationIds,
                animationId,
              ],
              updatedAt: new Date().toISOString(),
            },
          };
        }),
      feedBroccoli: (amount = 1) => {
        const state = get();
        const safeAmount = Math.max(1, toNonNegativeInteger(amount));
        if (!state.character) {
          return false;
        }
        const spent = useRewardStore
          .getState()
          .spendBroccoli(safeAmount, 'feed-character');
        if (!spent) {
          return false;
        }
        const animation: CharacterAnimationState = 'eatingBroccoli';
        set({
          animation,
          character: {
            ...state.character,
            happiness: Math.min(
              CHARACTER_MAX_HAPPINESS,
              state.character.happiness +
                safeAmount * CHARACTER_FEED_HAPPINESS_GAIN,
            ),
            animation,
            updatedAt: new Date().toISOString(),
          },
        });
        return true;
      },
      reset: () => set(initialCharacterState),
      setHasHydrated: (hasHydrated) => set({ hasHydrated }),
    }),
    {
      name: createStorageName('character'),
      storage: yomyomStorage,
      version: STORE_STORAGE_VERSION,
      partialize: (state) => ({
        character: state.character,
        fitnessPoints: state.fitnessPoints,
        level: state.level,
        animation: state.animation,
        dailyBodyProgress: state.dailyBodyProgress,
        lastBodyMessage: state.lastBodyMessage,
      }),
      merge: (persisted, current) => {
        const stored = persisted as Partial<CharacterStore>;
        return {
          ...current,
          ...stored,
          character: stored.character
            ? normalizeCharacter(stored.character)
            : current.character,
          dailyBodyProgress: stored.dailyBodyProgress ?? [],
          lastBodyMessage: stored.lastBodyMessage ?? null,
        };
      },
      onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
    },
  ),
);

export const characterStore = useCharacterStore;
