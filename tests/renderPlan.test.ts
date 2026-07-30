import { describe, expect, it } from 'vitest';

import { buildCharacterRenderPlan } from '../src/character/renderPlan';
import {
  buildVisualRegressionMatrix,
  compareGeometrySnapshots,
  createGeometrySnapshot,
  VISUAL_REGRESSION_ANIMATIONS,
} from '../src/character/visualRegression';
import { BODY_STAGES } from '../src/character/types';
import {
  CLOTHING_MANIFESTS_BY_ITEM_ID,
  PRODUCTION_READY_CLOTHING_ITEM_IDS,
} from '../src/config/clothingCatalog';
import { STORE_ITEMS } from '../src/config/game';
import {
  EMPTY_EQUIPPED_ITEMS,
  equipStoreItem,
  unequipCategory,
} from '../src/domain/equipment';
import type { EquippedItems } from '../src/domain/models';

const CRITICAL_PROGRESS = [0, 0.18, 0.32, 0.44, 0.56, 0.7, 0.84, 1] as const;

function equipmentWith(...itemIds: string[]): EquippedItems {
  let equipment = EMPTY_EQUIPPED_ITEMS;
  for (const itemId of itemIds) {
    const item = STORE_ITEMS.find((candidate) => candidate.id === itemId);
    if (!item) throw new Error(`Unknown test item ${itemId}`);
    const result = equipStoreItem(equipment, item, STORE_ITEMS);
    if (!result.ok) throw new Error(result.message);
    equipment = result.equipment;
  }
  return equipment;
}

describe('character render plan', () => {
  it('tam beden görünürlüğünü seçimleri silmeden çözer ve kostüm çıkarılınca geri getirir', () => {
    const equipment = equipmentWith(
      'top-mint-tee',
      'bottom-trail-shorts',
      'shoes-sport',
      'outfit-daily-walk',
    );
    expect(equipment.topId).toBe('top-mint-tee');
    expect(equipment.bottomId).toBe('bottom-trail-shorts');
    expect(equipment.shoesId).toBe('shoes-sport');

    const covered = buildCharacterRenderPlan({
      bodyStage: 0,
      animationName: 'walking',
      progress: 0.25,
      equipment,
      manifestsById: CLOTHING_MANIFESTS_BY_ITEM_ID,
    });
    expect(covered.visibleItemIds).toContain('outfit-daily-walk');
    expect(covered.suppressedItemIds).toEqual(expect.arrayContaining([
      'top-mint-tee',
      'bottom-trail-shorts',
    ]));
    expect(covered.visibleItemIds).toContain('shoes-sport');

    const restored = buildCharacterRenderPlan({
      bodyStage: 0,
      animationName: 'walking',
      progress: 0.25,
      equipment: unequipCategory(equipment, 'fullBody'),
      manifestsById: CLOTHING_MANIFESTS_BY_ITEM_ID,
    });
    expect(restored.visibleItemIds).toEqual(expect.arrayContaining([
      'top-mint-tee',
      'bottom-trail-shorts',
      'shoes-sport',
    ]));
  });

  it('weighted meshleri bütün beden ve temel animasyon kritik pozlarında finite tutar', () => {
    const representativeItems = [
      'top-mint-tee',
      'bottom-trail-shorts',
      'shoes-sport',
      'glasses-round',
      'hat-sun',
      'outfit-raincoat',
    ] as const;
    const failures: string[] = [];
    let sampleCount = 0;

    for (const itemId of representativeItems) {
      const equipment = equipmentWith(itemId);
      for (const bodyStage of BODY_STAGES) {
        for (const animationName of VISUAL_REGRESSION_ANIMATIONS) {
          for (const progress of CRITICAL_PROGRESS) {
            const id = `${itemId}/${bodyStage}/${animationName}/${progress}`;
            const plan = buildCharacterRenderPlan({
              bodyStage,
              animationName,
              progress,
              equipment,
              manifestsById: CLOTHING_MANIFESTS_BY_ITEM_ID,
            });
            sampleCount += 1;
            if (plan.errors.length || plan.attachments.length === 0) failures.push(`${id}: ${plan.errors.join(',') || 'empty'}`);
            for (const attachment of plan.attachments) {
              for (const vertex of attachment.vertices) {
                if (!Number.isFinite(vertex.x) || !Number.isFinite(vertex.y)) failures.push(`${id}: non-finite ${attachment.attachment.id}`);
              }
            }
          }
        }
      }
    }

    expect(sampleCount).toBe(
      representativeItems.length * BODY_STAGES.length *
      VISUAL_REGRESSION_ANIMATIONS.length * CRITICAL_PROGRESS.length,
    );
    expect(failures).toEqual([]);
  }, 60_000);

  it('occlusion, mask ve layer order sonuçlarını deterministik üretir', () => {
    const input = {
      bodyStage: 7 as const,
      animationName: 'running' as const,
      progress: 0.32,
      equipment: equipmentWith('top-mint-tee', 'bottom-trail-shorts', 'shoes-sport'),
      manifestsById: CLOTHING_MANIFESTS_BY_ITEM_ID,
    };
    const first = buildCharacterRenderPlan(input);
    const second = buildCharacterRenderPlan(input);
    // Shoes are authored to swallow the foot; torso panels only hug the body.
    expect(first.hiddenBodyRegions).toEqual(['feet']);
    expect(first.activeMaskIds.length).toBeGreaterThan(0);
    expect(first.attachments.map((attachment) => attachment.layerOrder)).toEqual(
      [...first.attachments].map((attachment) => attachment.layerOrder).sort((a, b) => a - b),
    );

    const golden = createGeometrySnapshot('same-input', first);
    const actual = createGeometrySnapshot('same-input', second);
    expect(compareGeometrySnapshots(golden, actual)).toEqual({
      passed: true,
      maximumPointDelta: 0,
      attachmentMismatch: false,
    });
  });

  it('kısmen kaplanan uzuvları gizlemez, yoksa kolun ve bacağın kalanı boşlukta kalır', () => {
    // Kol ve pantolon parçaları kemiğin tamamını değil bir bölümünü kaplar
    // (`heightScale` < 1), bu yüzden uzvun tamamını gizlemek dirsekten
    // bileğe kadar kopuk bir boşluk bırakır.
    const partiallyCoveredLimbs = [
      'upperArmLeft',
      'upperArmRight',
      'upperLegLeft',
      'upperLegRight',
      'lowerArmLeft',
      'lowerArmRight',
      'lowerLegLeft',
      'lowerLegRight',
    ];

    for (const manifest of Object.values(CLOTHING_MANIFESTS_BY_ITEM_ID)) {
      const hiddenRegions = manifest.occlusionRules?.hideBodyRegions ?? [];
      const wronglyHidden = hiddenRegions.filter(
        (region) => partiallyCoveredLimbs.includes(region),
      );
      expect(`${manifest.itemId}: ${wronglyHidden.join(',')}`).toBe(`${manifest.itemId}: `);
    }
  });

  it('bir bölge yalnızca onu kaplayan bir parça varken gizlenir', () => {
    // Dinozor kostümünde ayak parçası yok; ayakları gizlemek onları yok ederdi.
    const dinosaur = CLOTHING_MANIFESTS_BY_ITEM_ID['outfit-dinosaur'];
    expect(dinosaur.occlusionRules?.hideBodyRegions).not.toContain('feet');

    const plan = buildCharacterRenderPlan({
      bodyStage: 0,
      animationName: 'walking',
      progress: 0.3,
      equipment: equipmentWith('outfit-dinosaur'),
      manifestsById: CLOTHING_MANIFESTS_BY_ITEM_ID,
    });
    expect(plan.hiddenBodyRegions).not.toContain('feet');
    // Kostüm kendi kuyruğunu getirdiği için gövde kuyruğu gizlenebilir.
    expect(plan.hiddenBodyRegions).toContain('tail');
  });

  it('her attachment için kapalı bir siluet çevresi üretir', () => {
    const plan = buildCharacterRenderPlan({
      bodyStage: -7,
      animationName: 'dancing',
      progress: 0.44,
      equipment: equipmentWith('top-mint-tee', 'bottom-trail-shorts', 'shoes-sport'),
      manifestsById: CLOTHING_MANIFESTS_BY_ITEM_ID,
    });

    expect(plan.attachments.length).toBeGreaterThan(0);
    for (const attachment of plan.attachments) {
      // Siluet dolgusu, üçgenlerin tek tek çizilmesinin yerine geçer.
      expect(attachment.outline.length).toBeGreaterThanOrEqual(3);
      expect(new Set(attachment.outline).size).toBe(attachment.outline.length);
      for (const point of attachment.outline) {
        expect(Number.isFinite(point.x)).toBe(true);
        expect(Number.isFinite(point.y)).toBe(true);
      }
      // Çevre noktaları deforme olmuş mesh'in kendi noktalarıdır.
      for (const point of attachment.outline) {
        expect(attachment.vertices).toContain(point);
      }
    }
  });

  it('exact stage profili eksikse yakın bedene fallback yapmaz', () => {
    const source = CLOTHING_MANIFESTS_BY_ITEM_ID['top-mint-tee'];
    const incomplete = {
      ...source,
      bodyProfiles: source.bodyProfiles.filter((profile) => profile.bodyStage !== 3),
    };
    const plan = buildCharacterRenderPlan({
      bodyStage: 3,
      animationName: 'idle',
      progress: 0,
      equipment: equipmentWith('top-mint-tee'),
      manifestsById: { ...CLOTHING_MANIFESTS_BY_ITEM_ID, 'top-mint-tee': incomplete },
    });
    expect(plan.attachments).toHaveLength(0);
    expect(plan.errors.join('\n')).toMatch(/exact bodyStage 3 profile is missing/);
  });
});

describe('visual regression matrix', () => {
  it('her yayınlanabilir kıyafet için 15 × 12 × 8 isimlendirilmiş screenshot vakası üretir', () => {
    const matrix = buildVisualRegressionMatrix(PRODUCTION_READY_CLOTHING_ITEM_IDS);
    expect(matrix).toHaveLength(
      PRODUCTION_READY_CLOTHING_ITEM_IDS.length * 15 * 12 * 8,
    );
    expect(new Set(matrix.map((entry) => entry.id)).size).toBe(matrix.length);
    expect(new Set(matrix.map((entry) => entry.screenshotName)).size).toBe(matrix.length);
    expect(matrix.every((entry) => entry.route.startsWith('/dev/clothing-lab?'))).toBe(true);
    expect(matrix.some((entry) => entry.id.includes('__stage-neg-7__running__arm-extreme'))).toBe(true);
    expect(matrix.some((entry) => entry.id.includes('__stage-pos-7__jumping__apex'))).toBe(true);
  });
});

