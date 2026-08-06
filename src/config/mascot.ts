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
  'very-plump': require('../../assets/mascot/broccoli/orange-active/01-very-plump.png'),
  plump: require('../../assets/mascot/broccoli/orange-active/02-plump.png'),
  soft: require('../../assets/mascot/broccoli/orange-active/03-soft.png'),
  balanced: require('../../assets/mascot/broccoli/orange-active/04-balanced.png'),
  active: require('../../assets/mascot/broccoli/orange-active/05-active.png'),
  fit: require('../../assets/mascot/broccoli/orange-active/06-fit.png'),
  'very-fit': require('../../assets/mascot/broccoli/orange-active/07-very-fit.png'),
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
