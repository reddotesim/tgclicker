import fs from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { IDatabase } from './database.interface';
import { User } from '../shared/types';
import { calculatePassiveIncome, applyClicks, purchaseUpgrade } from '../utils/game';

const DB_FILE = path.resolve(__dirname, '../../local_database.json');

export class LocalDatabase implements IDatabase {
  private lockPromise: Promise<void> = Promise.resolve();

  // Queue helper to ensure atomic reads/writes
  private async withLock<T>(operation: () => Promise<T>): Promise<T> {
    let releaseLock!: () => void;
    const nextLock = new Promise<void>((resolve) => {
      releaseLock = resolve;
    });
    const previousLock = this.lockPromise;
    this.lockPromise = nextLock;

    await previousLock;
    try {
      return await operation();
    } finally {
      releaseLock();
    }
  }

  private async readData(): Promise<Record<string, User>> {
    if (!existsSync(DB_FILE)) {
      return {};
    }
    try {
      const content = await fs.readFile(DB_FILE, 'utf-8');
      return JSON.parse(content);
    } catch (error) {
      console.error('Failed to read local database, resetting:', error);
      return {};
    }
  }

  private async writeData(data: Record<string, User>): Promise<void> {
    await fs.writeFile(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
  }

  private calculateReferralFields(user: User, allUsers: User[]): User {
    const referredFriends = allUsers.filter((u) => u.referredById === user.telegramId);
    const activeReferralCount = referredFriends.filter((u) => u.clicksCount >= 100).length;
    const inviterBonus = Math.min(activeReferralCount * 0.5, 5.0);
    const inviteeBonus = (user.referredById && user.clicksCount >= 100) ? 0.5 : 0;
    return {
      ...user,
      activeReferralCount,
      referralBonus: inviterBonus + inviteeBonus,
    };
  }

  async getUser(telegramId: string): Promise<User | null> {
    return this.withLock(async () => {
      const data = await this.readData();
      const user = data[telegramId];
      if (!user) return null;

      const allUsers = Object.values(data);

      // Automatically sync and apply passive income since last load
      const { updatedUser, earnings } = calculatePassiveIncome(user);
      if (earnings > 0) {
        data[telegramId] = updatedUser;
        await this.writeData(data);
        return this.calculateReferralFields(updatedUser, Object.values(data));
      }

      return this.calculateReferralFields(user, allUsers);
    });
  }

  async createUser(user: Omit<User, 'id'>): Promise<User> {
    return this.withLock(async () => {
      const data = await this.readData();
      if (data[user.telegramId]) {
        return this.calculateReferralFields(data[user.telegramId], Object.values(data));
      }

      const newUser: User = {
        ...user,
        id: Math.random().toString(36).substring(2, 9),
      };

      data[user.telegramId] = newUser;
      await this.writeData(data);
      return this.calculateReferralFields(newUser, Object.values(data));
    });
  }

  async updateBalance(telegramId: string, clicks: number, boosterActive: boolean): Promise<User> {
    return this.withLock(async () => {
      const data = await this.readData();
      const user = data[telegramId];
      if (!user) throw new Error(`User not found: ${telegramId}`);

      const now = new Date();
      const userWithReferrals = this.calculateReferralFields(user, Object.values(data));

      // 1. Apply passive income
      const { updatedUser: userWithPassive } = calculatePassiveIncome(userWithReferrals, now);

      // 2. Apply clicks
      const userWithClicks = applyClicks(userWithPassive, clicks, boosterActive, now);

      data[telegramId] = userWithClicks;
      await this.writeData(data);
      return this.calculateReferralFields(userWithClicks, Object.values(data));
    });
  }

  async saveAdView(telegramId: string, type: string): Promise<void> {
    // Write ad logs directly to console in local development
    console.log(`[Ad View Log] User ${telegramId} watched an ad of type: ${type}`);
  }

  async getLeaderboard(): Promise<User[]> {
    return this.withLock(async () => {
      const data = await this.readData();
      const users = Object.values(data);
      // Sort desc by balance, filter out cheaters, limit to top 10
      const leaderboard = users
        .filter((u) => !u.flaggedAsCheater)
        .sort((a, b) => b.balance - a.balance)
        .slice(0, 10);
      return leaderboard.map((u) => this.calculateReferralFields(u, users));
    });
  }

  async buyUpgrade(telegramId: string, upgradeId: string): Promise<User> {
    return this.withLock(async () => {
      const data = await this.readData();
      const user = data[telegramId];
      if (!user) throw new Error(`User not found: ${telegramId}`);

      const now = new Date();
      const userWithReferrals = this.calculateReferralFields(user, Object.values(data));
      // 1. Sync passive income before buy
      const { updatedUser: syncedUser } = calculatePassiveIncome(userWithReferrals, now);

      // 2. Buy upgrade
      const upgradedUser = purchaseUpgrade(syncedUser, upgradeId);

      data[telegramId] = upgradedUser;
      await this.writeData(data);
      return this.calculateReferralFields(upgradedUser, Object.values(data));
    });
  }

  async activateBooster(telegramId: string, durationMs: number): Promise<User> {
    return this.withLock(async () => {
      const data = await this.readData();
      const user = data[telegramId];
      if (!user) throw new Error(`User not found: ${telegramId}`);

      const now = new Date();
      const expiry = new Date(now.getTime() + durationMs);

      const updatedUser: User = {
        ...user,
        boosterExpiresAt: expiry.toISOString(),
      };

      data[telegramId] = updatedUser;
      await this.writeData(data);
      return this.calculateReferralFields(updatedUser, Object.values(data));
    });
  }

  async updateUser(telegramId: string, updates: Partial<User>): Promise<User> {
    return this.withLock(async () => {
      const data = await this.readData();
      const user = data[telegramId];
      if (!user) throw new Error(`User not found: ${telegramId}`);

      const updatedUser: User = {
        ...user,
        ...updates,
      };

      data[telegramId] = updatedUser;
      await this.writeData(data);
      return this.calculateReferralFields(updatedUser, Object.values(data));
    });
  }

  async getAllUsers(): Promise<User[]> {
    return this.withLock(async () => {
      const data = await this.readData();
      const users = Object.values(data);
      return users.map((u) => this.calculateReferralFields(u, users));
    });
  }

  async deleteUser(telegramId: string): Promise<void> {
    return this.withLock(async () => {
      const data = await this.readData();
      if (data[telegramId]) {
        delete data[telegramId];
        await this.writeData(data);
      }
    });
  }

  async getReferredFriends(telegramId: string): Promise<User[]> {
    return this.withLock(async () => {
      const data = await this.readData();
      const allUsers = Object.values(data);
      const referred = allUsers.filter((u) => u.referredById === telegramId);
      return referred.map((user) => this.calculateReferralFields(user, allUsers));
    });
  }
}
