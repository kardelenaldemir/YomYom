import type {
  BodyStage,
  Character,
  DailyBodyProgress,
  EquippedItems,
} from '@/domain/models';

export interface CharacterProfileDocument {
  id: string;
  userId: string;
  name: string;
  bodyStage: BodyStage;
  minimumBodyStage: -7;
  maximumBodyStage: 7;
  consecutiveGoalCompletedDays: number;
  consecutiveGoalMissedDays: number;
  lastBodyUpdateDate: string | null;
  lastGoalCompleted: boolean | null;
  equippedItems: EquippedItems;
  fitnessPoints: number;
  level: number;
  updatedAt: string;
}

export interface CharacterSyncSnapshot {
  character: CharacterProfileDocument;
  bodyProgress: readonly DailyBodyProgress[];
}

export interface CharacterSyncAdapter {
  load(userId: string): Promise<CharacterSyncSnapshot | null>;
  save(snapshot: CharacterSyncSnapshot): Promise<void>;
}

export interface FirestoreDocumentClient {
  getDocument<T>(path: string): Promise<T | null>;
  setDocument<T>(path: string, value: T, options?: { merge?: boolean }): Promise<void>;
}

let configuredAdapter: CharacterSyncAdapter | null = null;

export function setCharacterSyncAdapter(adapter: CharacterSyncAdapter | null): void {
  configuredAdapter = adapter;
}

export function toCharacterProfileDocument(
  character: Character,
): CharacterProfileDocument {
  return {
    id: character.id,
    userId: character.userId,
    name: character.name,
    bodyStage: character.bodyStage,
    minimumBodyStage: -7,
    maximumBodyStage: 7,
    consecutiveGoalCompletedDays: character.consecutiveGoalCompletedDays,
    consecutiveGoalMissedDays: character.consecutiveGoalMissedDays,
    lastBodyUpdateDate: character.lastBodyUpdateDate,
    lastGoalCompleted: character.lastGoalCompleted,
    equippedItems: character.equippedItems,
    fitnessPoints: character.fitnessPoints,
    level: character.level,
    updatedAt: character.updatedAt,
  };
}

export async function saveCharacterSnapshot(
  character: Character,
  bodyProgress: readonly DailyBodyProgress[],
): Promise<void> {
  if (!configuredAdapter) return;
  await configuredAdapter.save({
    character: toCharacterProfileDocument(character),
    bodyProgress,
  });
}

export async function loadCharacterSnapshot(
  userId: string,
): Promise<CharacterSyncSnapshot | null> {
  return configuredAdapter?.load(userId) ?? null;
}

/**
 * Connect this adapter to Firebase Web SDK wrappers (`getDoc`/`setDoc`). The
 * domain remains Firebase-independent and is testable without credentials.
 */
export function createFirestoreCharacterSyncAdapter(
  client: FirestoreDocumentClient,
): CharacterSyncAdapter {
  return {
    async load(userId) {
      const character = await client.getDocument<CharacterProfileDocument>(
        `users/${userId}/characters/yomyom`,
      );
      if (!character) return null;
      const bodyProgress =
        (await client.getDocument<DailyBodyProgress[]>(
          `users/${userId}/characterState/bodyProgress`,
        )) ?? [];
      return { character, bodyProgress };
    },
    async save(snapshot) {
      const userId = snapshot.character.userId;
      await client.setDocument(
        `users/${userId}/characters/yomyom`,
        snapshot.character,
        { merge: true },
      );
      await Promise.all(
        snapshot.bodyProgress.map((progress) =>
          client.setDocument(
            `users/${userId}/bodyProgress/${progress.date}`,
            progress,
            { merge: false },
          ),
        ),
      );
      await client.setDocument(
        `users/${userId}/characterState/bodyProgress`,
        [...snapshot.bodyProgress],
        { merge: false },
      );
    },
  };
}
