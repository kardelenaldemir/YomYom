import type { BodyStage } from '@/domain/models';

export interface BroccoliCrownGeometry {
  centerLeft: number;
  centerTopOffset: number;
  centerSize: number;
  leftFloretLeft: number;
  rightFloretLeft: number;
  sideTopOffset: number;
  sideSize: number;
  sideCenterOffset: number;
  branchLength: number;
  branchAngle: number;
  leftBranchLeft: number;
  rightBranchLeft: number;
  branchTopOffset: number;
}

const CHARACTER_CANVAS_CENTER = 120;

/**
 * Keeps the crown centered on the canvas while progressively moving the side
 * florets away from the middle. This deliberately does not use body width:
 * the body narrows toward +7, so body-relative coordinates would make the
 * crown collapse inward at exactly the moment it should branch out.
 */
export function getBroccoliCrownGeometry(
  bodyStage: BodyStage,
): BroccoliCrownGeometry {
  const progress = (bodyStage + 7) / 14;
  const centerSize = 52;
  const sideSize = 44;
  const sideCenterOffset = 24 + progress * 26;
  const leftSideCenter = CHARACTER_CANVAS_CENTER - sideCenterOffset;
  const rightSideCenter = CHARACTER_CANVAS_CENTER + sideCenterOffset;
  const branchLength = 28 + progress * 16;
  const branchAngle = 18 + progress * 17;
  const leftBranchCenter = (leftSideCenter + 108) / 2;

  return {
    centerLeft: CHARACTER_CANVAS_CENTER - centerSize / 2,
    centerTopOffset: -39,
    centerSize,
    leftFloretLeft: leftSideCenter - sideSize / 2,
    rightFloretLeft: rightSideCenter - sideSize / 2,
    sideTopOffset: -25 + progress * 14,
    sideSize,
    sideCenterOffset,
    branchLength,
    branchAngle,
    leftBranchLeft: leftBranchCenter - 6,
    rightBranchLeft: CHARACTER_CANVAS_CENTER * 2 - leftBranchCenter - 6,
    branchTopOffset: -6,
  };
}

export type FullBodyOutfitDesignKind =
  | 'walk-set'
  | 'tracksuit'
  | 'raincoat'
  | 'explorer'
  | 'camper'
  | 'superhero'
  | 'dinosaur'
  | 'bee'
  | 'sleep';

export interface FullBodyOutfitVisual {
  design: FullBodyOutfitDesignKind;
  primary: string;
  secondary: string;
  accent: string;
}

export const FULL_BODY_OUTFIT_VISUALS = {
  'outfit-daily-walk': {
    design: 'walk-set',
    primary: '#A9DDE5',
    secondary: '#4F76B7',
    accent: '#FFF7E8',
  },
  'outfit-tracksuit': {
    design: 'tracksuit',
    primary: '#5A8FD8',
    secondary: '#DCEBFF',
    accent: '#F4C84E',
  },
  'outfit-raincoat': {
    design: 'raincoat',
    primary: '#F4C84E',
    secondary: '#D69B27',
    accent: '#FFF2A8',
  },
  'outfit-explorer': {
    design: 'explorer',
    primary: '#B68C5A',
    secondary: '#F0D19B',
    accent: '#416D4B',
  },
  'outfit-camper': {
    design: 'camper',
    primary: '#6F9C68',
    secondary: '#D2B37B',
    accent: '#365E3E',
  },
  'outfit-superhero': {
    design: 'superhero',
    primary: '#E96B69',
    secondary: '#4568B2',
    accent: '#FFD45A',
  },
  'outfit-dinosaur': {
    design: 'dinosaur',
    primary: '#6CAF74',
    secondary: '#BCE39B',
    accent: '#315C3A',
  },
  'outfit-bee': {
    design: 'bee',
    primary: '#F3C84A',
    secondary: '#364038',
    accent: '#FFF1A8',
  },
  'outfit-sleep': {
    design: 'sleep',
    primary: '#A795CE',
    secondary: '#E8DDF7',
    accent: '#FFF1A6',
  },
} as const satisfies Record<string, FullBodyOutfitVisual>;

const FALLBACK_OUTFIT_VISUAL: FullBodyOutfitVisual =
  FULL_BODY_OUTFIT_VISUALS['outfit-daily-walk'];

export function getFullBodyOutfitVisual(
  itemId: string,
): FullBodyOutfitVisual {
  return (
    FULL_BODY_OUTFIT_VISUALS[
      itemId as keyof typeof FULL_BODY_OUTFIT_VISUALS
    ] ?? FALLBACK_OUTFIT_VISUAL
  );
}

