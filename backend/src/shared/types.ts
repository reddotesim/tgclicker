export interface User {
  id?: string;
  telegramId: string;
  username?: string;
  firstName?: string;
  balance: number;
  passiveIncomePerHour: number;
  clickPower: number;
  lastSyncAt: string; // ISO date string
  boosterExpiresAt: string | null; // ISO date string
  upgrades: Record<string, number>; // { [upgradeId]: level }
  flaggedAsCheater: boolean;
  referredById?: string | null;
  clicksCount: number;
  referralBonus?: number;
  activeReferralCount?: number;
}

export type UpgradeType = 'click' | 'passive';

export interface Upgrade {
  id: string;
  name: string;
  description: string;
  baseCost: number;
  costMultiplier: number;
  effectValue: number; // effect added per level
  type: UpgradeType;
}

export const UPGRADES: Record<string, Upgrade> = {
  multitap: {
    id: 'multitap',
    name: 'Multitap Boost',
    description: 'Increase points gained per tap (+0.1 per level)',
    baseCost: 100,
    costMultiplier: 2.0,
    effectValue: 0.1, // +0.1 click power per level
    type: 'click',
  },
  auto_clicker: {
    id: 'auto_clicker',
    name: 'Auto-Clicker Bot',
    description: 'Automated clicking bot (+10 passive income/hour)',
    baseCost: 500,
    costMultiplier: 1.5,
    effectValue: 10, // +10 passive income/hour per level
    type: 'passive',
  },
  ton_mine: {
    id: 'ton_mine',
    name: 'TG Mining Farm',
    description: 'Hardware farm mining TG (+120 passive income/hour)',
    baseCost: 4000,
    costMultiplier: 1.6,
    effectValue: 120, // +120 passive income/hour per level
    type: 'passive',
  },
};

/**
 * Calculates the cost of upgrading to the next level.
 * Formula: baseCost * (costMultiplier ^ currentLevel)
 */
export function getUpgradeCost(upgradeId: string, currentLevel: number): number {
  const upgrade = UPGRADES[upgradeId];
  if (!upgrade) return Infinity;
  return Math.round(upgrade.baseCost * Math.pow(upgrade.costMultiplier, currentLevel));
}

/**
 * Calculates the total effect value of an upgrade at its current level.
 */
export function getUpgradeEffect(upgradeId: string, level: number): number {
  const upgrade = UPGRADES[upgradeId];
  if (!upgrade) return 0;
  return upgrade.effectValue * level;
}
