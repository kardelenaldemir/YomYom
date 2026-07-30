import { describe, expect, it } from 'vitest';

import {
  requireExactBodyProfile,
  resolveExactBodyProfile,
  type ClothingManifest,
} from '../src/character/clothing';
import { validateClothingManifest } from '../src/character/clothingValidation';
import { BODY_STAGES } from '../src/character/types';
import {
  CLOTHING_MANIFESTS,
  CLOTHING_MANIFESTS_BY_ITEM_ID,
  CLOTHING_VALIDATION_BY_ITEM_ID,
  CLOTHING_VALIDATION_CONTEXT,
  PRODUCTION_READY_CLOTHING_ITEM_IDS,
} from '../src/config/clothingCatalog';
import { STORE_ITEMS } from '../src/config/game';

describe('rigged clothing catalog', () => {
  it('covers every wearable store item exactly once', () => {
    const expected = STORE_ITEMS.filter((item) => item.category)
      .map((item) => item.id)
      .sort();
    const actual = CLOTHING_MANIFESTS.map((manifest) => manifest.itemId).sort();

    expect(actual).toEqual(expected);
    expect(new Set(actual).size).toBe(actual.length);
  });

  it('publishes only manifests that pass the complete validation contract', () => {
    expect(PRODUCTION_READY_CLOTHING_ITEM_IDS).toHaveLength(
      CLOTHING_MANIFESTS.length,
    );
    for (const manifest of CLOTHING_MANIFESTS) {
      const status = CLOTHING_VALIDATION_BY_ITEM_ID[manifest.itemId];
      expect(status.isValid, status.errors.join('\n')).toBe(true);
      expect(status.isProductionReady, status.errors.join('\n')).toBe(true);
      expect(status.hasValidMeshWeights).toBe(true);
      expect(status.hasValidMeshIndices).toBe(true);
      expect(status.hasValidOcclusionRules).toBe(true);
    }
  });

  it('requires an exact, independently meshed profile for all fifteen stages', () => {
    for (const manifest of CLOTHING_MANIFESTS) {
      expect(manifest.bodyProfiles.map((profile) => profile.bodyStage)).toEqual(
        BODY_STAGES,
      );
      expect(
        new Set(
          manifest.bodyProfiles.flatMap((profile) =>
            profile.meshes.map((mesh) => mesh.id),
          ),
        ).size,
      ).toBe(
        manifest.bodyProfiles.reduce(
          (total, profile) => total + profile.meshes.length,
          0,
        ),
      );

      const wide = requireExactBodyProfile(manifest, -7);
      const slim = requireExactBodyProfile(manifest, 7);
      expect(wide.meshes[0].vertices).not.toEqual(slim.meshes[0].vertices);
    }
  });

  it('never substitutes the nearest body profile', () => {
    const source = CLOTHING_MANIFESTS_BY_ITEM_ID['top-mint-tee'];
    const incomplete: ClothingManifest = {
      ...source,
      supportedBodyStages: source.supportedBodyStages.filter(
        (stage) => stage !== 3,
      ),
      bodyProfiles: source.bodyProfiles.filter(
        (profile) => profile.bodyStage !== 3,
      ),
    };

    expect(resolveExactBodyProfile(incomplete, 3)).toBeUndefined();
    expect(() => requireExactBodyProfile(incomplete, 3)).toThrow(
      /exact bodyStage 3/,
    );
    expect(
      validateClothingManifest(incomplete, CLOTHING_VALIDATION_CONTEXT)
        .isProductionReady,
    ).toBe(false);
  });

  it('uses multi-part construction for each representative equipment slot', () => {
    const examples = [
      'top-mint-tee',
      'bottom-trail-shorts',
      'shoes-sport',
      'glasses-round',
      'hat-sun',
      'outfit-raincoat',
    ] as const;

    for (const itemId of examples) {
      const manifest = CLOTHING_MANIFESTS_BY_ITEM_ID[itemId];
      const profile = requireExactBodyProfile(manifest, 0);
      expect(profile.attachments.length).toBeGreaterThan(1);
      expect(new Set(profile.attachments.map((item) => item.id)).size).toBe(
        profile.attachments.length,
      );
    }
  });

  it('rejects an unweighted mesh vertex', () => {
    const source = CLOTHING_MANIFESTS_BY_ITEM_ID['bottom-trail-shorts'];
    const sourceProfile = requireExactBodyProfile(source, 0);
    const sourceMesh = sourceProfile.meshes[0];
    const invalidProfile = {
      ...sourceProfile,
      meshes: [
        {
          ...sourceMesh,
          vertices: [
            { ...sourceMesh.vertices[0], weights: [] },
            ...sourceMesh.vertices.slice(1),
          ],
        },
        ...sourceProfile.meshes.slice(1),
      ],
    };
    const invalid: ClothingManifest = {
      ...source,
      bodyProfiles: source.bodyProfiles.map((profile) =>
        profile.bodyStage === 0 ? invalidProfile : profile,
      ),
    };
    const status = validateClothingManifest(
      invalid,
      CLOTHING_VALIDATION_CONTEXT,
    );

    expect(status.hasValidMeshWeights).toBe(false);
    expect(status.isProductionReady).toBe(false);
    expect(status.errors.join('\n')).toMatch(/one to four weights/);
  });

  it('keeps every vertex weight normalized and tied to canonical bones', () => {
    for (const manifest of CLOTHING_MANIFESTS) {
      for (const profile of manifest.bodyProfiles) {
        for (const mesh of profile.meshes) {
          for (const vertex of mesh.vertices) {
            expect(
              vertex.weights.reduce((total, weight) => total + weight.weight, 0),
            ).toBeCloseTo(1, 6);
            expect(vertex.weights.length).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it('assigns a unique authored silhouette to every item', () => {
    const designs = CLOTHING_MANIFESTS.map(
      (manifest) => manifest.design.designId,
    );
    const silhouettes = CLOTHING_MANIFESTS.map(
      (manifest) => manifest.design.silhouette,
    );

    expect(new Set(designs).size).toBe(designs.length);
    expect(new Set(silhouettes).size).toBe(silhouettes.length);
    expect(
      CLOTHING_MANIFESTS.every(
        (manifest) => manifest.design.construction.length >= 2,
      ),
    ).toBe(true);
  });
});
