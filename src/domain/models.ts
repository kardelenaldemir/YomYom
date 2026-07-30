export type EntityId = string;
export type ISODateKey = string;
export type ISODateTime = string;

export type ActivityLevel =
  | 'veryLow'
  | 'occasional'
  | 'regular'
  | 'veryActive';

export type AppLanguage = 'tr' | 'en';
export type AppTheme = 'system' | 'light' | 'dark';
export type DistanceUnit = 'kilometer' | 'mile';

export interface User {
  id: EntityId;
  email: string;
  displayName: string;
  avatarUrl?: string;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  lastLoginAt?: ISODateTime;
}

export interface UserSettings {
  userId: EntityId;
  dailyStepGoal: number;
  activityLevel: ActivityLevel;
  language: AppLanguage;
  theme: AppTheme;
  distanceUnit: DistanceUnit;
  timeZone: string;
  hasCompletedOnboarding: boolean;
  heightCm?: number;
  weightKg?: number;
  privacyConsentAt?: ISODateTime;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export type CharacterEvolutionStage =
  | 'starter'
  | 'moving'
  | 'energetic'
  | 'fit'
  | 'super';

export type BodyStage =
  | -7 | -6 | -5 | -4 | -3 | -2 | -1
  | 0
  | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type EquipmentCategory =
  | 'top'
  | 'bottom'
  | 'fullBody'
  | 'shoes'
  | 'headwear'
  | 'glasses'
  | 'faceAccessory'
  | 'handAccessory'
  | 'backAccessory'
  | 'tailAccessory';

export interface EquipmentRules {
  incompatibleItemIds?: string[];
}

export type KnownCharacterAnimationState =
  | 'idle'
  | 'sleeping'
  | 'wakingUp'
  | 'walking'
  | 'running'
  | 'jumping'
  | 'tired'
  | 'happy'
  | 'celebrating'
  | 'transforming'
  | 'eatingBroccoli'
  | 'waving'
  | 'surprised'
  | 'dancing';

/**
 * Known states receive autocomplete while custom animation keys remain possible.
 */
export type CharacterAnimationState =
  | KnownCharacterAnimationState
  | (string & {});

export interface CharacterAppearance {
  evolutionStage: CharacterEvolutionStage;
  bodyAssetKey: string;
  skinTone: string;
  outfitId?: EntityId;
  hatId?: EntityId;
  shoesId?: EntityId;
  accessoryIds: EntityId[];
  effectId?: EntityId;
  roomDecorationIds: EntityId[];
}

export interface CharacterEvolution {
  level: number;
  stage: CharacterEvolutionStage;
  displayName: string;
  minimumFitnessPoints: number;
  maximumFitnessPoints?: number;
  unlockedAt?: ISODateTime;
  assetKey: string;
}

export interface CharacterAnimation {
  id: EntityId;
  state: CharacterAnimationState;
  assetKey: string;
  loop: boolean;
  durationMs?: number;
  unlocked: boolean;
}

export interface Character {
  id: EntityId;
  userId: EntityId;
  name: string;
  fitnessPoints: number;
  level: number;
  happiness: number;
  bodyStage: BodyStage;
  minimumBodyStage: -7;
  maximumBodyStage: 7;
  consecutiveGoalCompletedDays: number;
  consecutiveGoalMissedDays: number;
  lastBodyUpdateDate: ISODateKey | null;
  lastGoalCompleted: boolean | null;
  equippedItems: EquippedItems;
  appearance: CharacterAppearance;
  evolution: CharacterEvolution;
  animation: CharacterAnimationState;
  unlockedAnimationIds: EntityId[];
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface DailyBodyProgress {
  id: string;
  userId: string;
  date: ISODateKey;
  dailyStepGoal: number;
  finalStepCount: number;
  goalCompleted: boolean | null;
  status: 'completed' | 'missed' | 'unknown';
  previousBodyStage: BodyStage;
  newBodyStage: BodyStage;
  message: string;
  processedAt: ISODateTime;
}

export type StepSource =
  | 'pedometer'
  | 'healthConnect'
  | 'healthKit'
  | 'device'
  | 'mock'
  | 'unknown';

export type StepPermissionStatus =
  | 'undetermined'
  | 'granted'
  | 'denied'
  | 'blocked'
  | 'unavailable';

export type StepSensorStatus =
  | 'unknown'
  | 'available'
  | 'unavailable'
  | 'error';

export type SyncStatus = 'pending' | 'synced' | 'failed';

export interface DailyStepRecord {
  id: EntityId;
  userId: EntityId;
  date: ISODateKey;
  stepCount: number;
  goal: number;
  goalPercentage: number;
  rewardedSteps: number;
  broccoliEarned: number;
  distance: number;
  activeMinutes: number;
  source: StepSource;
  lastSyncedAt: ISODateTime | null;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface StepSyncRecord {
  id: EntityId;
  userId: EntityId;
  date: ISODateKey;
  source: StepSource;
  sourceRecordId?: string;
  rangeStartedAt: ISODateTime;
  rangeEndedAt: ISODateTime;
  reportedSteps: number;
  acceptedSteps: number;
  previousStepCount: number;
  idempotencyKey: string;
  status: SyncStatus;
  syncedAt?: ISODateTime;
  errorMessage?: string;
  createdAt: ISODateTime;
}

export type StepRewardBonusType =
  | 'stepInterval'
  | 'goal50'
  | 'goal100'
  | 'goal150'
  | 'streak3'
  | 'streak7'
  | 'levelUp'
  | 'achievement';

export interface StepRewardTransaction {
  id: EntityId;
  userId: EntityId;
  date: ISODateKey;
  startStepCount: number;
  endStepCount: number;
  rewardedStepAmount: number;
  broccoliEarned: number;
  bonusType: StepRewardBonusType;
  idempotencyKey: string;
  processedAt: ISODateTime;
}

export interface StepGoal {
  id: EntityId;
  userId: EntityId;
  stepCount: number;
  isCustom: boolean;
  effectiveFrom: ISODateKey;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface StepStreak {
  userId: EntityId;
  currentDaily: number;
  longestDaily: number;
  currentWeekly: number;
  longestWeekly: number;
  lastCompletedGoalDate: ISODateKey | null;
  qualifyingDates: ISODateKey[];
  updatedAt: ISODateTime;
}

export type AchievementMetric =
  | 'dailySteps'
  | 'completedGoals'
  | 'dailyStreak'
  | 'totalSteps'
  | 'morningWalks'
  | 'eveningWalks'
  | 'completeWeeks';

export type InventoryItemType =
  | 'outfit'
  | 'hat'
  | 'shoes'
  | 'accessory'
  | 'animation'
  | 'roomDecoration'
  | 'effect';

export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic';

export type AchievementReward =
  | { type: 'broccoli'; amount: number }
  | { type: 'item'; itemId: EntityId }
  | { type: 'animation'; animationId: EntityId };

export interface Achievement {
  id: EntityId;
  title: string;
  description: string;
  metric: AchievementMetric;
  threshold: number;
  reward: AchievementReward;
  hidden?: boolean;
}

export interface UserAchievement {
  id: EntityId;
  userId: EntityId;
  achievementId: EntityId;
  progress: number;
  unlockedAt: ISODateTime | null;
  claimedAt: ISODateTime | null;
}

export type InventoryAcquisitionSource =
  | 'starter'
  | 'store'
  | 'achievement'
  | 'streak'
  | 'level';

export interface InventoryItem {
  id: EntityId;
  userId: EntityId;
  storeItemId: EntityId;
  type: InventoryItemType;
  quantity: number;
  acquiredAt: ISODateTime;
  source: InventoryAcquisitionSource;
}

export type StoreUnlockRequirement =
  | { type: 'none' }
  | { type: 'totalSteps'; amount: number }
  | { type: 'dailyStreak'; amount: number }
  | { type: 'characterLevel'; amount: number }
  | { type: 'achievement'; achievementId: EntityId };

export interface StoreItem {
  id: EntityId;
  name: string;
  description: string;
  type: InventoryItemType;
  category?: EquipmentCategory;
  broccoliPrice: number;
  rarity: ItemRarity;
  assetKey: string;
  previewImageUrl?: string;
  /** Links commerce metadata to the renderer-neutral rig clothing manifest. */
  clothingManifestId?: string;
  equipmentRules?: EquipmentRules;
  unlockRequirement: StoreUnlockRequirement;
  isAvailable: boolean;
}

export interface EquippedItems {
  topId: EntityId | null;
  bottomId: EntityId | null;
  fullBodyId: EntityId | null;
  shoesId: EntityId | null;
  headwearId: EntityId | null;
  glassesId: EntityId | null;
  faceAccessoryId: EntityId | null;
  handAccessoryId: EntityId | null;
  backAccessoryId: EntityId | null;
  tailAccessoryId: EntityId | null;
  /** Legacy fields retained for persisted v1 data migration. */
  outfitId?: EntityId;
  hatId?: EntityId;
  accessoryIds?: EntityId[];
  effectId?: EntityId;
  roomDecorationIds?: EntityId[];
}

export interface NotificationQuietHours {
  enabled: boolean;
  start: string;
  end: string;
}

export interface NotificationPreference {
  userId: EntityId;
  enabled: boolean;
  goalReminders: boolean;
  progressUpdates: boolean;
  streakReminders: boolean;
  achievementUpdates: boolean;
  reminderTimes: string[];
  quietHours: NotificationQuietHours;
  timeZone: string;
  updatedAt: ISODateTime;
}

export type NotificationPermissionStatus =
  | 'undetermined'
  | 'granted'
  | 'denied'
  | 'blocked';

export interface ScheduledNotification {
  id: EntityId;
  kind: 'goalReminder' | 'progress' | 'streak' | 'achievement';
  scheduledFor: ISODateTime;
  createdAt: ISODateTime;
}

export interface AchievementMetrics {
  dailySteps: number;
  completedGoals: number;
  dailyStreak: number;
  totalSteps: number;
  morningWalks: number;
  eveningWalks: number;
  completeWeeks: number;
}

export interface StepReadRequest {
  start: Date;
  end: Date;
  date: ISODateKey;
}

export interface StepReadResult {
  steps: number;
  source: StepSource;
  sourceRecordId?: string;
}
export interface HistoricalStepReadResult extends StepReadResult {
  date: ISODateKey;
}


/**
 * Platform adapters (Pedometer, Health Connect, HealthKit) implement this
 * contract. Returned steps are the authoritative cumulative total for the
 * requested local calendar day, never a mutable user-entered value.
 */
export interface StepDataProvider {
  readonly source: StepSource;
  isAvailable(): Promise<boolean>;
  getPermissionStatus(): Promise<StepPermissionStatus>;
  requestPermission(): Promise<StepPermissionStatus>;
  readSteps(request: StepReadRequest): Promise<StepReadResult>;
  readHistory?(
    startDate: ISODateKey,
    endDate: ISODateKey,
  ): Promise<HistoricalStepReadResult[]>;
}

export interface AuthCredentials {
  email: string;
  password: string;
}

export interface RegistrationInput extends AuthCredentials {
  displayName: string;
}

export interface AuthResult {
  user: User;
  accessToken?: string;
}

export interface AuthProvider {
  signIn(credentials: AuthCredentials): Promise<AuthResult>;
  register(input: RegistrationInput): Promise<AuthResult>;
  signOut?(): Promise<void>;
  deleteAccount?(): Promise<void>;
}
