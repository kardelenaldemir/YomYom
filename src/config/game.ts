import type {
  Achievement,
  ActivityLevel,
  CharacterEvolution,
  EquipmentCategory,
  StoreItem,
} from '../domain/models';

export const DEFAULT_DAILY_STEP_GOAL = 4_000;
export const DAILY_STEP_GOAL_OPTIONS = [
  2_000,
  4_000,
  6_000,
  8_000,
  10_000,
] as const;
export const CUSTOM_STEP_GOAL_MIN = 500;
export const CUSTOM_STEP_GOAL_MAX = 100_000;

export const ACTIVITY_LEVEL_GOALS: Readonly<Record<ActivityLevel, number>> = {
  veryLow: 2_000,
  occasional: 4_000,
  regular: 6_000,
  veryActive: 8_000,
};

export const STEP_REWARD_INTERVAL = 500;
export const BROCCOLI_PER_STEP_INTERVAL = 1;

export const GOAL_BONUSES = [
  { ratio: 0.5, broccoli: 3, bonusType: 'goal50' },
  { ratio: 1, broccoli: 10, bonusType: 'goal100' },
  { ratio: 1.5, broccoli: 5, bonusType: 'goal150' },
] as const;

export const STREAK_BONUSES = [
  { days: 3, broccoli: 10, bonusType: 'streak3' },
  { days: 7, broccoli: 25, bonusType: 'streak7' },
] as const;

export const FITNESS_STEP_INTERVAL = 100;
export const FITNESS_POINTS_PER_INTERVAL = 1;
export const FITNESS_GOAL_COMPLETION_BONUS = 25;
export const FITNESS_SEVEN_DAY_STREAK_BONUS = 100;

export const CHARACTER_EVOLUTIONS: readonly CharacterEvolution[] = [
  {
    level: 1,
    stage: 'starter',
    displayName: 'Başlangıç YomYom',
    minimumFitnessPoints: 0,
    maximumFitnessPoints: 999,
    assetKey: 'yomyom-starter',
  },
  {
    level: 2,
    stage: 'moving',
    displayName: 'Hareketli YomYom',
    minimumFitnessPoints: 1_000,
    maximumFitnessPoints: 2_999,
    assetKey: 'yomyom-moving',
  },
  {
    level: 3,
    stage: 'energetic',
    displayName: 'Enerjik YomYom',
    minimumFitnessPoints: 3_000,
    maximumFitnessPoints: 6_999,
    assetKey: 'yomyom-energetic',
  },
  {
    level: 4,
    stage: 'fit',
    displayName: 'Fit YomYom',
    minimumFitnessPoints: 7_000,
    maximumFitnessPoints: 14_999,
    assetKey: 'yomyom-fit',
  },
  {
    level: 5,
    stage: 'super',
    displayName: 'Süper YomYom',
    minimumFitnessPoints: 15_000,
    assetKey: 'yomyom-super',
  },
] as const;

export const DEFAULT_STRIDE_LENGTH_METERS = 0.75;
export const DEFAULT_WALKING_CADENCE_STEPS_PER_MINUTE = 100;
export const COMPLETE_WEEK_GOAL_DAYS = 7;
export const CHARACTER_MAX_HAPPINESS = 100;
export const CHARACTER_FEED_HAPPINESS_GAIN = 8;

export const ACHIEVEMENTS: readonly Achievement[] = [
  {
    id: 'first-1000-steps',
    title: 'İlk 1.000 Adım',
    description: 'Bir günde 1.000 adıma ulaş.',
    metric: 'dailySteps',
    threshold: 1_000,
    reward: { type: 'broccoli', amount: 5 },
  },
  {
    id: 'first-daily-goal',
    title: 'İlk Hedef',
    description: 'İlk günlük adım hedefini tamamla.',
    metric: 'completedGoals',
    threshold: 1,
    reward: { type: 'broccoli', amount: 10 },
  },
  {
    id: 'three-day-streak',
    title: 'Üç Gün Yan Yana',
    description: '3 günlük yürüyüş serisine ulaş.',
    metric: 'dailyStreak',
    threshold: 3,
    reward: { type: 'broccoli', amount: 10 },
  },
  {
    id: 'seven-day-streak',
    title: 'Bir Haftalık Ritim',
    description: '7 günlük yürüyüş serisine ulaş.',
    metric: 'dailyStreak',
    threshold: 7,
    reward: { type: 'item', itemId: 'outfit-tracksuit' },
  },
  {
    id: 'ten-thousand-step-day',
    title: '10.000 Adımlık Gün',
    description: 'Bir günde 10.000 adım at.',
    metric: 'dailySteps',
    threshold: 10_000,
    reward: { type: 'broccoli', amount: 20 },
  },
  {
    id: 'total-50000-steps',
    title: '50.000 Adım',
    description: 'Toplam 50.000 adıma ulaş.',
    metric: 'totalSteps',
    threshold: 50_000,
    reward: { type: 'broccoli', amount: 25 },
  },
  {
    id: 'total-100000-steps',
    title: '100.000 Adım',
    description: 'Toplam 100.000 adıma ulaş.',
    metric: 'totalSteps',
    threshold: 100_000,
    reward: { type: 'item', itemId: 'outfit-explorer' },
  },
  {
    id: 'total-500000-steps',
    title: '500.000 Adım',
    description: 'Toplam 500.000 adıma ulaş.',
    metric: 'totalSteps',
    threshold: 500_000,
    reward: { type: 'item', itemId: 'outfit-superhero' },
  },
  {
    id: 'morning-walk',
    title: 'Güne Hareketle Başla',
    description: 'Sabah yürüyüşü yap.',
    metric: 'morningWalks',
    threshold: 1,
    reward: { type: 'broccoli', amount: 5 },
  },
  {
    id: 'evening-walk',
    title: 'Akşam Gezintisi',
    description: 'Akşam yürüyüşü yap.',
    metric: 'eveningWalks',
    threshold: 1,
    reward: { type: 'broccoli', amount: 5 },
  },
  {
    id: 'complete-week',
    title: 'Haftanın Her Günü',
    description: 'Aynı hafta içinde her gün hedefini tamamla.',
    metric: 'completeWeeks',
    threshold: 1,
    reward: { type: 'animation', animationId: 'animation-dancing' },
  },
] as const;

const BASE_STORE_ITEMS: readonly StoreItem[] = [
  {
    id: 'outfit-daily-walk',
    name: 'Günlük Yürüyüş Kıyafeti',
    description: 'Her yürüyüşe uygun rahat başlangıç kıyafeti.',
    type: 'outfit',
    broccoliPrice: 0,
    rarity: 'common',
    assetKey: 'outfit-daily-walk',
    unlockRequirement: { type: 'none' },
    isAvailable: true,
  },
  {
    id: 'outfit-tracksuit',
    name: 'Eşofman Takımı',
    description: 'Hareketli günler için renkli bir takım.',
    type: 'outfit',
    broccoliPrice: 45,
    rarity: 'uncommon',
    assetKey: 'outfit-tracksuit',
    unlockRequirement: { type: 'dailyStreak', amount: 7 },
    isAvailable: true,
  },
  {
    id: 'outfit-raincoat',
    name: 'Yağmurluk',
    description: 'Yağmurlu yürüyüşler için.',
    type: 'outfit',
    broccoliPrice: 35,
    rarity: 'common',
    assetKey: 'outfit-raincoat',
    unlockRequirement: { type: 'none' },
    isAvailable: true,
  },
  {
    id: 'hat-sun',
    name: 'Güneş Şapkası',
    description: 'Güneşli günlerin neşeli şapkası.',
    type: 'hat',
    broccoliPrice: 20,
    rarity: 'common',
    assetKey: 'hat-sun',
    unlockRequirement: { type: 'none' },
    isAvailable: true,
  },
  {
    id: 'accessory-running-band',
    name: 'Koşu Bandı',
    description: 'Enerjik YomYom için sportif aksesuar.',
    type: 'accessory',
    broccoliPrice: 30,
    rarity: 'uncommon',
    assetKey: 'accessory-running-band',
    unlockRequirement: { type: 'characterLevel', amount: 2 },
    isAvailable: true,
  },
  {
    id: 'shoes-sport',
    name: 'Spor Ayakkabı',
    description: 'Adımlarına renk katan ayakkabılar.',
    type: 'shoes',
    broccoliPrice: 40,
    rarity: 'uncommon',
    assetKey: 'shoes-sport',
    unlockRequirement: { type: 'totalSteps', amount: 25_000 },
    isAvailable: true,
  },
  {
    id: 'outfit-explorer',
    name: 'Gezgin Kostümü',
    description: 'Yeni rotalara çıkmayı seven YomYom için.',
    type: 'outfit',
    broccoliPrice: 80,
    rarity: 'rare',
    assetKey: 'outfit-explorer',
    unlockRequirement: { type: 'totalSteps', amount: 100_000 },
    isAvailable: true,
  },
  {
    id: 'outfit-camper',
    name: 'Kampçı Kostümü',
    description: 'Doğa yürüyüşlerine hazır.',
    type: 'outfit',
    broccoliPrice: 70,
    rarity: 'rare',
    assetKey: 'outfit-camper',
    unlockRequirement: { type: 'characterLevel', amount: 3 },
    isAvailable: true,
  },
  {
    id: 'outfit-superhero',
    name: 'Süper Kahraman Kostümü',
    description: 'Uzun yolculukların nadir ödülü.',
    type: 'outfit',
    broccoliPrice: 0,
    rarity: 'epic',
    assetKey: 'outfit-superhero',
    unlockRequirement: {
      type: 'achievement',
      achievementId: 'total-500000-steps',
    },
    isAvailable: true,
  },
  {
    id: 'outfit-dinosaur',
    name: 'Dinozor Kostümü',
    description: 'Gümbür gümbür yürüyüşler için.',
    type: 'outfit',
    broccoliPrice: 100,
    rarity: 'rare',
    assetKey: 'outfit-dinosaur',
    unlockRequirement: { type: 'characterLevel', amount: 4 },
    isAvailable: true,
  },
  {
    id: 'outfit-bee',
    name: 'Arı Kostümü',
    description: 'Hareketli ve neşeli bir görünüm.',
    type: 'outfit',
    broccoliPrice: 90,
    rarity: 'rare',
    assetKey: 'outfit-bee',
    unlockRequirement: { type: 'dailyStreak', amount: 30 },
    isAvailable: true,
  },
  {
    id: 'outfit-sleep',
    name: 'Uyku Kostümü',
    description: 'Dinlenme günlerinin rahat kostümü.',
    type: 'outfit',
    broccoliPrice: 25,
    rarity: 'common',
    assetKey: 'outfit-sleep',
    unlockRequirement: { type: 'none' },
    isAvailable: true,
  },
  {
    id: 'animation-dancing',
    name: 'Dans Animasyonu',
    description: 'YomYom hedef tamamlanınca dans eder.',
    type: 'animation',
    broccoliPrice: 60,
    rarity: 'rare',
    assetKey: 'animation-dancing',
    unlockRequirement: { type: 'achievement', achievementId: 'complete-week' },
    isAvailable: true,
  },
] as const;

const EXTRA_LAYERED_ITEMS: readonly StoreItem[] = [
  { id: 'top-mint-tee', name: 'Nane Tişört', description: 'Her vücut aşamasına uyumlanan rahat bir üst.', type: 'outfit', category: 'top', broccoliPrice: 18, rarity: 'common', assetKey: 'top-mint-tee', unlockRequirement: { type: 'none' }, isAvailable: true },
  { id: 'bottom-trail-shorts', name: 'Yürüyüş Şortu', description: 'Hareketli günlerin renkli alt giyimi.', type: 'outfit', category: 'bottom', broccoliPrice: 22, rarity: 'common', assetKey: 'bottom-trail-shorts', unlockRequirement: { type: 'none' }, isAvailable: true },
  { id: 'glasses-round', name: 'Yuvarlak Gözlük', description: 'YomYom’a meraklı bir ifade verir.', type: 'accessory', category: 'glasses', broccoliPrice: 16, rarity: 'common', assetKey: 'glasses-round', unlockRequirement: { type: 'none' }, isAvailable: true },
  { id: 'back-leaf-wings', name: 'Yaprak Kanatlar', description: 'Karakterin arkasında birlikte hareket eden kanatlar.', type: 'accessory', category: 'backAccessory', broccoliPrice: 55, rarity: 'rare', assetKey: 'back-leaf-wings', unlockRequirement: { type: 'characterLevel', amount: 2 }, isAvailable: true },
  { id: 'tail-sprout', name: 'Filiz Kuyruk', description: 'Neşeli bir arka katman aksesuarı.', type: 'accessory', category: 'tailAccessory', broccoliPrice: 28, rarity: 'uncommon', assetKey: 'tail-sprout', unlockRequirement: { type: 'none' }, isAvailable: true },
  { id: 'face-star', name: 'Yıldız Yüz Süsü', description: 'Yanağa takılan küçük bir yıldız.', type: 'accessory', category: 'faceAccessory', broccoliPrice: 14, rarity: 'common', assetKey: 'face-star', unlockRequirement: { type: 'none' }, isAvailable: true },
  { id: 'hand-water-bottle', name: 'Su Şişesi', description: 'Yürüyüşlerde elde taşınan aksesuar.', type: 'accessory', category: 'handAccessory', broccoliPrice: 24, rarity: 'common', assetKey: 'hand-water-bottle', unlockRequirement: { type: 'none' }, isAvailable: true },
] as const;

function categoryFor(item: StoreItem): EquipmentCategory | undefined {
  if (item.category) return item.category;
  if (item.type === 'outfit') return 'fullBody';
  if (item.type === 'hat') return 'headwear';
  if (item.type === 'shoes') return 'shoes';
  if (item.id === 'accessory-running-band') return 'headwear';
  return item.type === 'accessory' ? 'handAccessory' : undefined;
}

export const STORE_ITEMS: readonly StoreItem[] = [
  ...BASE_STORE_ITEMS,
  ...EXTRA_LAYERED_ITEMS,
].map((item) => {
  const category = categoryFor(item);
  return {
    ...item,
    category,
    previewImageUrl: category
      ? `procedural://clothing/${item.assetKey}/preview`
      : item.previewImageUrl,
    clothingManifestId: category ? item.id : undefined,
    // Full-body/under-layer occlusion lives solely on the rig clothing
    // manifest (`ClothingManifest.occlusionRules` in clothingCatalog.ts),
    // which is what `renderPlan.ts` actually consults at render time.
    // `equipmentRules` here is reserved for real equip-time incompatibility
    // rules (`incompatibleItemIds`) so there is exactly one authored source
    // for suppression behaviour.
    equipmentRules: item.equipmentRules,
  };
});

export const STORE_STORAGE_VERSION = 1;
