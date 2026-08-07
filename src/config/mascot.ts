import type { MascotStageId } from '@/domain/mascot';

export const MASCOT_OUTFIT_IDS = ['orange-active'] as const;

export type MascotOutfitId = (typeof MASCOT_OUTFIT_IDS)[number];

export interface MascotOutfitDefinition {
  id: MascotOutfitId;
  label: string;
  /** Every outfit supplies a body-fitted render for all seven stages. */
  images: Readonly<Record<MascotStageId, number>>;
}

const orangeActiveImages = {
  'very-plump': require('../../assets/mascot/broccoli/orange-active/01-very-plump.webp'),
  plump: require('../../assets/mascot/broccoli/orange-active/02-plump.webp'),
  soft: require('../../assets/mascot/broccoli/orange-active/03-soft.webp'),
  balanced: require('../../assets/mascot/broccoli/orange-active/04-balanced.webp'),
  active: require('../../assets/mascot/broccoli/orange-active/05-active.webp'),
  fit: require('../../assets/mascot/broccoli/orange-active/06-fit.webp'),
  'very-fit': require('../../assets/mascot/broccoli/orange-active/07-very-fit.webp'),
} satisfies Record<MascotStageId, number>;

export const MASCOT_OUTFITS: Readonly<
  Record<MascotOutfitId, MascotOutfitDefinition>
> = {
  'orange-active': {
    id: 'orange-active',
    label: 'Turuncu hareket seti',
    images: orangeActiveImages,
  },
};

export function mascotImageFor(
  stage: MascotStageId,
  outfit: MascotOutfitId = 'orange-active',
): number {
  return MASCOT_OUTFITS[outfit].images[stage];
}
