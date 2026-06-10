import { User, getUpgradeCost, UPGRADES } from '../shared/types';

// Cap offline earnings at 3 hours (10,800,000 ms)
export const OFFLINE_EARNINGS_CAP_MS = 3 * 60 * 60 * 1000;

/**
 * Calculates and applies passive offline income since the last sync.
 * Caps the offline income calculation at 3 hours.
 */
export function calculatePassiveIncome(user: User, now: Date = new Date()): { updatedUser: User; earnings: number } {
  const lastSync = new Date(user.lastSyncAt);
  const elapsedMs = now.getTime() - lastSync.getTime();

  if (elapsedMs <= 0) {
    return { updatedUser: user, earnings: 0 };
  }

  // Cap elapsed time to offline earnings limit
  const cappedElapsedMs = Math.min(elapsedMs, OFFLINE_EARNINGS_CAP_MS);
  const hours = cappedElapsedMs / (1000 * 60 * 60);
  const earnings = Math.floor(user.passiveIncomePerHour * hours);

  const updatedUser: User = {
    ...user,
    balance: user.balance + earnings,
    lastSyncAt: now.toISOString(),
  };

  return { updatedUser, earnings };
}

/**
 * Applies points earned from manual clicks, factoring in server-validated booster state.
 */
export function applyClicks(user: User, clicks: number, clientSaysBoosterActive: boolean, now: Date = new Date()): User {
  if (clicks <= 0) return user;

  // Determine if booster is ACTUALLY active server-side
  const isBoosterActive =
    user.boosterExpiresAt !== null && new Date(user.boosterExpiresAt) > now;

  const multiplier = isBoosterActive ? 5 : 1;
  const referralBonus = user.referralBonus || 0;
  const clickValue = (user.clickPower + referralBonus) * multiplier;
  const clickEarnings = clicks * clickValue;

  return {
    ...user,
    balance: user.balance + clickEarnings,
    clicksCount: (user.clicksCount || 0) + clicks,
  };
}

/**
 * Validates and purchases an upgrade, updating stats and deducting user balance.
 */
export function purchaseUpgrade(user: User, upgradeId: string): User {
  const upgrade = UPGRADES[upgradeId];
  if (!upgrade) {
    throw new Error(`Invalid upgrade ID: ${upgradeId}`);
  }

  const currentLevel = user.upgrades[upgradeId] || 0;
  const cost = getUpgradeCost(upgradeId, currentLevel);

  if (user.balance < cost) {
    throw new Error(`Insufficient balance. Required: ${cost}, Available: ${user.balance}`);
  }

  const nextLevel = currentLevel + 1;
  const updatedUpgrades = {
    ...user.upgrades,
    [upgradeId]: nextLevel,
  };

  let updatedClickPower = user.clickPower;
  let updatedPassiveIncome = user.passiveIncomePerHour;

  if (upgrade.type === 'click') {
    updatedClickPower += upgrade.effectValue;
  } else if (upgrade.type === 'passive') {
    updatedPassiveIncome += upgrade.effectValue;
  }

  return {
    ...user,
    balance: user.balance - cost,
    clickPower: updatedClickPower,
    passiveIncomePerHour: updatedPassiveIncome,
    upgrades: updatedUpgrades,
  };
}
