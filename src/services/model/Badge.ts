const BADGES: BadgeInfo[] = [
  {
    id: 1n,
    translationNode: 'donor',
    icon: 'fa-gift',
    backColor: '#a03acb',
    frontColor: '#ffffff',
  }, {
    id: 2n,
    translationNode: 'developer',
    icon: 'fa-code',
    backColor: '#00bebe',
    frontColor: '#000000',
  }, {
    id: 3n,
    translationNode: 'translator',
    icon: 'fa-language',
    backColor: '#dada00',
    frontColor: '#000000',
  }, {
    id: 4n,
    translationNode: 'earlyAdopter',
    icon: 'fa-plug',
    backColor: '#77ff77',
    frontColor: '#000000',
  }
];

export type BadgeId = bigint;

export interface BadgeInfo {
  id: BadgeId;
  translationNode: string;
  icon: string;
  backColor: string;
  frontColor: string;
}

export interface UserBadge {
  id: BadgeId;
  shown: boolean;
}

export function getBadgeById(id: BadgeId): BadgeInfo | undefined {
  return BADGES.find((badge) => badge.id === id);
}
