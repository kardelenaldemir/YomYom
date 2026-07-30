import { describe, expect, it } from 'vitest';

import {
  ANIMATION_CLIPS,
  CHARACTER_ANIMATION_NAMES,
  getAnimationClip,
} from '../src/character/animations';
import {
  BODY_RIG_PROFILES,
  getBodyRigProfile,
} from '../src/character/bodyProfiles';
import {
  advanceBodyStageTransition,
  createBodyStageTransition,
  getBodyStagePreloadWindow,
} from '../src/character/bodyTransition';
import {
  applyMatrix,
  interpolateRigPoses,
  invertMatrix,
  multiplyMatrices,
  resolveRestPose,
  sampleAnimation,
  sampleRigPose,
  sampleRigPoseAtTime,
  transformToMatrix,
} from '../src/character/pose';
import {
  ANCHOR_DEFINITIONS,
  ANCHOR_NAMES,
  BODY_REGION_NAMES,
  BONE_DEFINITIONS,
  BONE_NAMES,
  CHARACTER_SKELETON,
  DEFAULT_DRAW_ORDER,
  SLOT_DEFINITIONS,
  SLOT_NAMES,
  SKELETON_VERSION,
} from '../src/character/skeleton';
import {
  BODY_STAGES,
  type Matrix2D,
  type Transform2D,
} from '../src/character/types';

const CRITICAL_PROGRESS = [0, 0.14, 0.25, 0.42, 0.5, 0.6, 0.75, 0.88, 1];

function expectFiniteValues(value: object): void {
  for (const number of Object.values(value)) {
    expect(Number.isFinite(number)).toBe(true);
  }
}

function hasFiniteValues(value: object): boolean {
  return Object.values(value).every(
    (number) => typeof number === 'number' && Number.isFinite(number),
  );
}

function expectMatrixCloseToIdentity(matrix: Matrix2D): void {
  expect(matrix.a).toBeCloseTo(1, 8);
  expect(matrix.b).toBeCloseTo(0, 8);
  expect(matrix.c).toBeCloseTo(0, 8);
  expect(matrix.d).toBeCloseTo(1, 8);
  expect(matrix.tx).toBeCloseTo(0, 8);
  expect(matrix.ty).toBeCloseTo(0, 8);
}

describe('YomYom ortak iskelet sözleşmesi', () => {
  it('kemikleri ebeveynden çocuğa sıralanmış, çevrimsiz tek bir hiyerarşide tutar', () => {
    const seen = new Set<string>();

    expect(BONE_DEFINITIONS[0]).toEqual({ name: 'root', parent: null });
    expect(new Set(BONE_NAMES).size).toBe(BONE_NAMES.length);

    for (const definition of BONE_DEFINITIONS) {
      if (definition.parent) expect(seen.has(definition.parent)).toBe(true);
      expect(seen.has(definition.name)).toBe(false);
      seen.add(definition.name);
    }

    expect(CHARACTER_SKELETON.version).toBe(SKELETON_VERSION);
    expect(CHARACTER_SKELETON.bones).toBe(BONE_DEFINITIONS);
  });

  it('slot, anchor, body region ve draw-order adlarını eksiksiz ve tekil tutar', () => {
    expect(DEFAULT_DRAW_ORDER).toEqual(SLOT_NAMES);
    expect(new Set(DEFAULT_DRAW_ORDER).size).toBe(DEFAULT_DRAW_ORDER.length);
    expect(new Set(ANCHOR_NAMES).size).toBe(ANCHOR_NAMES.length);
    expect(new Set(BODY_REGION_NAMES).size).toBe(BODY_REGION_NAMES.length);

    SLOT_DEFINITIONS.forEach((slot, index) => {
      expect(slot.defaultOrder).toBe(index);
      expect(slot.allowedBones).toContain(slot.defaultBone);
      expect(BONE_NAMES).toContain(slot.defaultBone);
      slot.allowedBones.forEach((bone) => expect(BONE_NAMES).toContain(bone));
    });
  });
});

describe('15 ayrı beden rig profili', () => {
  it('-7 ile +7 arasındaki her aşamayı tam bir profil olarak tanımlar', () => {
    expect(BODY_STAGES).toEqual([-7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7]);
    expect(BODY_RIG_PROFILES).toHaveLength(15);
    expect(BODY_RIG_PROFILES.map((profile) => profile.bodyStage)).toEqual(BODY_STAGES);

    for (const profile of BODY_RIG_PROFILES) {
      expect(getBodyRigProfile(profile.bodyStage)).toBe(profile);
      expect(profile.skeletonVersion).toBe(SKELETON_VERSION);
      expect(Object.keys(profile.bones).sort()).toEqual([...BONE_NAMES].sort());
      expect(Object.keys(profile.anchors).sort()).toEqual([...ANCHOR_NAMES].sort());
      expect(Object.keys(profile.regions).sort()).toEqual([...BODY_REGION_NAMES].sort());

      for (const bone of Object.values(profile.bones)) {
        expectFiniteValues(bone);
        expect(bone.length).toBeGreaterThanOrEqual(0);
        expect(bone.thickness).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('tek bir uniform scale yerine bağımsız ölçülmüş oranlar kullanır', () => {
    const shapeSignatures = BODY_RIG_PROFILES.map((profile) => JSON.stringify(profile.shape));
    expect(new Set(shapeSignatures).size).toBe(15);

    for (let index = 1; index < BODY_RIG_PROFILES.length; index += 1) {
      expect(BODY_RIG_PROFILES[index].shape.torsoWidth).toBeLessThan(
        BODY_RIG_PROFILES[index - 1].shape.torsoWidth,
      );
      expect(BODY_RIG_PROFILES[index].shape.torsoHeight).toBeGreaterThan(
        BODY_RIG_PROFILES[index - 1].shape.torsoHeight,
      );
    }

    const wide = getBodyRigProfile(-7).shape;
    const fit = getBodyRigProfile(7).shape;
    expect(wide.torsoWidth / fit.torsoWidth).not.toBeCloseTo(
      wide.upperArmLength / fit.upperArmLength,
      2,
    );
  });

  it('anchor semantiğini bütün bedenlerde aynı kemiğe bağlı tutar', () => {
    for (const profile of BODY_RIG_PROFILES) {
      const restPose = resolveRestPose(profile);

      for (const definition of ANCHOR_DEFINITIONS) {
        const authoredAnchor = profile.anchors[definition.name];
        const resolvedAnchor = restPose.anchors[definition.name];
        expect(authoredAnchor.bone).toBe(definition.bone);
        expect(resolvedAnchor.bone).toBe(definition.bone);

        const expectedPoint = applyMatrix(
          restPose.bones[definition.bone].world,
          authoredAnchor,
        );
        expect(resolvedAnchor.x).toBeCloseTo(expectedPoint.x, 8);
        expect(resolvedAnchor.y).toBeCloseTo(expectedPoint.y, 8);
        expectFiniteValues(resolvedAnchor.world);
      }
    }
  });
});

describe('deterministik animasyon sampler', () => {
  it('14 kapalı animasyon adının tümünde geçerli ve sıralı klipler sağlar', () => {
    expect(CHARACTER_ANIMATION_NAMES).toHaveLength(14);
    expect(Object.keys(ANIMATION_CLIPS).sort()).toEqual(
      [...CHARACTER_ANIMATION_NAMES].sort(),
    );

    for (const name of CHARACTER_ANIMATION_NAMES) {
      const clip = getAnimationClip(name);
      expect(clip.name).toBe(name);
      expect(clip.durationMs).toBeGreaterThan(0);
      expect(clip.keyframes.length).toBeGreaterThan(1);
      expect(clip.keyframes[0].progress).toBe(0);
      expect(clip.keyframes.at(-1)?.progress).toBe(1);

      for (let index = 1; index < clip.keyframes.length; index += 1) {
        expect(clip.keyframes[index].progress).toBeGreaterThan(
          clip.keyframes[index - 1].progress,
        );
      }
    }
  });

  it('15 beden × 14 animasyon × kritik pozlarda sonlu pose ve tam draw-order üretir', () => {
    const failures: string[] = [];
    const expectedSlots = [...SLOT_NAMES].sort().join('|');
    let sampleCount = 0;

    for (const bodyStage of BODY_STAGES) {
      for (const animationName of CHARACTER_ANIMATION_NAMES) {
        for (const progress of CRITICAL_PROGRESS) {
          const pose = sampleRigPose({ bodyStage, animationName, progress });
          const sampleId = `${bodyStage}/${animationName}/${progress}`;
          sampleCount += 1;

          if (pose.bodyStage !== bodyStage || pose.animationName !== animationName) {
            failures.push(`${sampleId}: identity`);
          }
          if (
            new Set(pose.drawOrder).size !== SLOT_NAMES.length ||
            [...pose.drawOrder].sort().join('|') !== expectedSlots
          ) {
            failures.push(`${sampleId}: draw-order`);
          }

          for (const bone of Object.values(pose.bones)) {
            if (
              !hasFiniteValues(bone.local) ||
              !hasFiniteValues(bone.world) ||
              !Number.isFinite(bone.length) ||
              !Number.isFinite(bone.thickness)
            ) {
              failures.push(`${sampleId}: bone:${bone.name}`);
              break;
            }
          }

          for (const anchor of Object.values(pose.anchors)) {
            if (
              !Number.isFinite(anchor.x) ||
              !Number.isFinite(anchor.y) ||
              !Number.isFinite(anchor.rotation) ||
              !hasFiniteValues(anchor.world)
            ) {
              failures.push(`${sampleId}: anchor:${anchor.name}`);
              break;
            }
          }
        }
      }
    }

    expect(sampleCount).toBe(
      BODY_STAGES.length * CHARACTER_ANIMATION_NAMES.length * CRITICAL_PROGRESS.length,
    );
    expect(failures).toEqual([]);
  }, 20_000);

  it('aynı girdiyi her çağrıda birebir aynı şekilde örnekler', () => {
    const input = { bodyStage: 3 as const, animationName: 'dancing' as const, progress: 0.376 };
    expect(sampleRigPose(input)).toEqual(sampleRigPose(input));
    expect(sampleAnimation('running', 0.337)).toEqual(sampleAnimation('running', 0.337));
  });

  it('loop klipleri sarar, tek seferlik klipleri son pozda tutar', () => {
    const running = getAnimationClip('running');
    const wrapped = sampleRigPoseAtTime({
      bodyStage: 0,
      animationName: 'running',
      elapsedMs: running.durationMs,
    });
    expect(wrapped.progress).toBe(0);

    const jumping = getAnimationClip('jumping');
    const completed = sampleRigPoseAtTime({
      bodyStage: 0,
      animationName: 'jumping',
      elapsedMs: jumping.durationMs * 2,
    });
    expect(completed.progress).toBe(1);
  });
});

describe('matris ve draw-order davranışı', () => {
  it('matris tersini hem birleşimde hem nokta dönüşümünde doğrular', () => {
    const transform: Transform2D = {
      x: 37.25,
      y: -18.75,
      rotation: 31,
      scaleX: 1.35,
      scaleY: 0.72,
      opacity: 0.8,
    };
    const matrix = transformToMatrix(transform);
    const inverse = invertMatrix(matrix);
    expectMatrixCloseToIdentity(multiplyMatrices(matrix, inverse));
    expectMatrixCloseToIdentity(multiplyMatrices(inverse, matrix));

    const localPoint = { x: 13.2, y: -6.75 };
    const worldPoint = applyMatrix(matrix, localPoint);
    const roundTrip = applyMatrix(inverse, worldPoint);
    expect(roundTrip.x).toBeCloseTo(localPoint.x, 8);
    expect(roundTrip.y).toBeCloseTo(localPoint.y, 8);
  });

  it('brokoli yerken el aksesuarını yüzün önüne alıp sonra varsayılana döndürür', () => {
    expect(sampleAnimation('eatingBroccoli', 0.1).drawOrder).toEqual(DEFAULT_DRAW_ORDER);

    const eatingOrder = sampleAnimation('eatingBroccoli', 0.5).drawOrder;
    expect(eatingOrder.indexOf('rightHandAccessory')).toBeGreaterThan(
      eatingOrder.indexOf('glasses'),
    );

    expect(sampleAnimation('eatingBroccoli', 0.95).drawOrder).toEqual(DEFAULT_DRAW_ORDER);
  });
});

describe('beden aşaması preload ve transition', () => {
  it('yalnızca mevcut ve komşu beden profillerini preload penceresine alır', () => {
    expect(getBodyStagePreloadWindow(-7)).toEqual([-7, -6]);
    expect(getBodyStagePreloadWindow(0)).toEqual([-1, 0, 1]);
    expect(getBodyStagePreloadWindow(7)).toEqual([6, 7]);
  });

  it('kaynak ve hedef preload pencerelerini tekilleştirir', () => {
    expect(createBodyStageTransition(-7, 7).preloadStages).toEqual([-7, -6, 6, 7]);
    expect(createBodyStageTransition(0, 1).preloadStages).toEqual([-1, 0, 1, 2]);

    const noChange = createBodyStageTransition(3, 3, 0);
    expect(noChange.durationMs).toBe(1);
    expect(noChange.progress).toBe(1);
    expect(noChange.complete).toBe(true);
  });

  it('geçiş ilerlemesini sınırlar ve bitiş durumunu doğru işaretler', () => {
    const transition = createBodyStageTransition(-2, 4, 400);
    expect(advanceBodyStageTransition(transition, -20).progress).toBe(0);
    expect(advanceBodyStageTransition(transition, 200)).toMatchObject({
      progress: 0.5,
      complete: false,
    });
    expect(advanceBodyStageTransition(transition, 400)).toMatchObject({
      progress: 1,
      complete: true,
    });
    expect(advanceBodyStageTransition(transition, 800).progress).toBe(1);
  });

  it('iki beden poseunu uçlarda korur ve ortada deterministik biçimde harmanlar', () => {
    const from = sampleRigPose({ bodyStage: -7, animationName: 'idle', progress: 0.25 });
    const to = sampleRigPose({ bodyStage: 7, animationName: 'celebrating', progress: 0.75 });

    const atStart = interpolateRigPoses(from, to, 0);
    const atEnd = interpolateRigPoses(from, to, 1);
    expect(atStart.bodyStage).toBe(from.bodyStage);
    expect(atStart.animationName).toBe(from.animationName);
    expect(atStart.drawOrder).toEqual(from.drawOrder);
    expect(atEnd.bodyStage).toBe(to.bodyStage);
    expect(atEnd.animationName).toBe(to.animationName);
    expect(atEnd.drawOrder).toEqual(to.drawOrder);

    for (const boneName of BONE_NAMES) {
      expect(atStart.bones[boneName].local.rotation).toBeCloseTo(
        from.bones[boneName].local.rotation,
        10,
      );
      expect(atStart.bones[boneName].world.tx).toBeCloseTo(
        from.bones[boneName].world.tx,
        10,
      );
      expect(atEnd.bones[boneName].local.rotation).toBeCloseTo(
        to.bones[boneName].local.rotation,
        10,
      );
      expect(atEnd.bones[boneName].world.tx).toBeCloseTo(
        to.bones[boneName].world.tx,
        10,
      );
    }

    const middle = interpolateRigPoses(from, to, 0.5);
    expect(middle.bones.root.local.x).toBeCloseTo(
      (from.bones.root.local.x + to.bones.root.local.x) / 2,
      8,
    );
    expect(middle.bones.root.world.tx).toBeCloseTo(
      (from.bones.root.world.tx + to.bones.root.world.tx) / 2,
      8,
    );
    for (const bone of Object.values(middle.bones)) {
      expectFiniteValues(bone.local);
      expectFiniteValues(bone.world);
    }
  });
});
