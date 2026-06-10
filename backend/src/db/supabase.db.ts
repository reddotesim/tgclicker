import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { IDatabase } from './database.interface';
import { User } from '../shared/types';
import { calculatePassiveIncome, applyClicks, purchaseUpgrade } from '../utils/game';
import { config } from '../config';

export class SupabaseDatabase implements IDatabase {
  private client: SupabaseClient;

  constructor() {
    if (!config.SUPABASE_URL || !config.SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error('Supabase URL and Service Role Key must be set in environment variables for Supabase mode.');
    }
    this.client = createClient(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY);
  }

  private mapRowToUser(row: any): User {
    return {
      id: row.id,
      telegramId: row.telegram_id,
      username: row.username || undefined,
      firstName: row.first_name || undefined,
      balance: parseFloat(row.balance),
      passiveIncomePerHour: parseFloat(row.passive_income_per_hour),
      clickPower: parseFloat(row.click_power),
      lastSyncAt: new Date(row.last_sync_at).toISOString(),
      boosterExpiresAt: row.booster_expires_at ? new Date(row.booster_expires_at).toISOString() : null,
      upgrades: row.upgrades || {},
      flaggedAsCheater: !!row.flagged_as_cheater,
      referredById: row.referred_by_id || null,
      clicksCount: parseInt(row.clicks_count || '0', 10),
    };
  }

  private mapUserToRow(user: Omit<User, 'id'>) {
    return {
      telegram_id: user.telegramId,
      username: user.username,
      first_name: user.firstName,
      balance: user.balance,
      passive_income_per_hour: user.passiveIncomePerHour,
      click_power: user.clickPower,
      last_sync_at: user.lastSyncAt,
      booster_expires_at: user.boosterExpiresAt,
      upgrades: user.upgrades,
      flagged_as_cheater: user.flaggedAsCheater,
      referred_by_id: user.referredById,
      clicks_count: user.clicksCount,
    };
  }

  private async populateReferralDetails(user: User): Promise<User> {
    const { count, error } = await this.client
      .from('users')
      .select('*', { count: 'exact', head: true })
      .eq('referred_by_id', user.telegramId)
      .gte('clicks_count', 100);

    if (error) {
      console.error('Error fetching active referrals count from Supabase:', error);
      throw error;
    }

    const activeReferralCount = count || 0;
    const inviterBonus = Math.min(activeReferralCount * 0.5, 5.0);
    const inviteeBonus = (user.referredById && user.clicksCount >= 100) ? 0.5 : 0;

    return {
      ...user,
      activeReferralCount,
      referralBonus: inviterBonus + inviteeBonus,
    };
  }

  private populateReferralDetailsForList(users: User[]): User[] {
    return users.map((user) => {
      const referredFriends = users.filter((u) => u.referredById === user.telegramId);
      const activeReferralCount = referredFriends.filter((u) => u.clicksCount >= 100).length;
      const inviterBonus = Math.min(activeReferralCount * 0.5, 5.0);
      const inviteeBonus = (user.referredById && user.clicksCount >= 100) ? 0.5 : 0;
      return {
        ...user,
        activeReferralCount,
        referralBonus: inviterBonus + inviteeBonus,
      };
    });
  }

  async getUser(telegramId: string): Promise<User | null> {
    const { data, error } = await this.client
      .from('users')
      .select('*')
      .eq('telegram_id', telegramId)
      .maybeSingle();

    if (error) {
      console.error('Error fetching user from Supabase:', error);
      throw error;
    }

    if (!data) return null;
    const user = this.mapRowToUser(data);
    const userWithReferrals = await this.populateReferralDetails(user);

    // Apply passive earnings since last sync
    const { updatedUser, earnings } = calculatePassiveIncome(userWithReferrals);
    if (earnings > 0) {
      // Save sync results
      const { data: updatedData, error: updateError } = await this.client
        .from('users')
        .update(this.mapUserToRow(updatedUser))
        .eq('telegram_id', telegramId)
        .select()
        .single();

      if (updateError) {
        console.error('Error syncing passive income to Supabase:', updateError);
        throw updateError;
      }
      const updatedUserObj = this.mapRowToUser(updatedData);
      return this.populateReferralDetails(updatedUserObj);
    }

    return userWithReferrals;
  }

  async createUser(user: Omit<User, 'id'>): Promise<User> {
    const { data, error } = await this.client
      .from('users')
      .insert([this.mapUserToRow(user)])
      .select()
      .single();

    if (error) {
      console.error('Error creating user in Supabase:', error);
      throw error;
    }

    const created = this.mapRowToUser(data);
    return this.populateReferralDetails(created);
  }

  async updateBalance(telegramId: string, clicks: number, boosterActive: boolean): Promise<User> {
    // Read user
    const user = await this.getUser(telegramId);
    if (!user) throw new Error(`User not found: ${telegramId}`);

    const now = new Date();
    // 1. Passive income
    const { updatedUser: userWithPassive } = calculatePassiveIncome(user, now);

    // 2. Clicks
    const userWithClicks = applyClicks(userWithPassive, clicks, boosterActive, now);

    const { data, error } = await this.client
      .from('users')
      .update(this.mapUserToRow(userWithClicks))
      .eq('telegram_id', telegramId)
      .select()
      .single();

    if (error) {
      console.error('Error updating balance in Supabase:', error);
      throw error;
    }

    const updated = this.mapRowToUser(data);
    return this.populateReferralDetails(updated);
  }

  async saveAdView(telegramId: string, type: string): Promise<void> {
    const { error } = await this.client
      .from('ad_views')
      .insert([{ telegram_id: telegramId, type }]);

    if (error) {
      console.error('Error saving ad view to Supabase:', error);
      throw error;
    }
  }

  async getLeaderboard(): Promise<User[]> {
    const { data, error } = await this.client
      .from('users')
      .select('*')
      .eq('flagged_as_cheater', false)
      .order('balance', { ascending: false })
      .limit(10);

    if (error) {
      console.error('Error fetching leaderboard from Supabase:', error);
      throw error;
    }

    const users = (data || []).map((row) => this.mapRowToUser(row));
    return Promise.all(users.map((u) => this.populateReferralDetails(u)));
  }

  async buyUpgrade(telegramId: string, upgradeId: string): Promise<User> {
    const user = await this.getUser(telegramId);
    if (!user) throw new Error(`User not found: ${telegramId}`);

    const now = new Date();
    const { updatedUser: syncedUser } = calculatePassiveIncome(user, now);
    const upgradedUser = purchaseUpgrade(syncedUser, upgradeId);

    const { data, error } = await this.client
      .from('users')
      .update(this.mapUserToRow(upgradedUser))
      .eq('telegram_id', telegramId)
      .select()
      .single();

    if (error) {
      console.error('Error purchasing upgrade in Supabase:', error);
      throw error;
    }

    const updated = this.mapRowToUser(data);
    return this.populateReferralDetails(updated);
  }

  async activateBooster(telegramId: string, durationMs: number): Promise<User> {
    const user = await this.getUser(telegramId);
    if (!user) throw new Error(`User not found: ${telegramId}`);

    const now = new Date();
    const expiry = new Date(now.getTime() + durationMs);

    const { data, error } = await this.client
      .from('users')
      .update({ booster_expires_at: expiry.toISOString() })
      .eq('telegram_id', telegramId)
      .select()
      .single();

    if (error) {
      console.error('Error activating booster in Supabase:', error);
      throw error;
    }

    const updated = this.mapRowToUser(data);
    return this.populateReferralDetails(updated);
  }

  async updateUser(telegramId: string, updates: Partial<User>): Promise<User> {
    // Helper to map updates
    const rowUpdates: any = {};
    if (updates.balance !== undefined) rowUpdates.balance = updates.balance;
    if (updates.clickPower !== undefined) rowUpdates.click_power = updates.clickPower;
    if (updates.passiveIncomePerHour !== undefined) rowUpdates.passive_income_per_hour = updates.passiveIncomePerHour;
    if (updates.lastSyncAt !== undefined) rowUpdates.last_sync_at = updates.lastSyncAt;
    if (updates.boosterExpiresAt !== undefined) rowUpdates.booster_expires_at = updates.boosterExpiresAt;
    if (updates.upgrades !== undefined) rowUpdates.upgrades = updates.upgrades;
    if (updates.flaggedAsCheater !== undefined) rowUpdates.flagged_as_cheater = updates.flaggedAsCheater;
    if (updates.referredById !== undefined) rowUpdates.referred_by_id = updates.referredById;
    if (updates.clicksCount !== undefined) rowUpdates.clicks_count = updates.clicksCount;

    const { data, error } = await this.client
      .from('users')
      .update(rowUpdates)
      .eq('telegram_id', telegramId)
      .select()
      .single();

    if (error) {
      console.error('Error updating user in Supabase:', error);
      throw error;
    }

    const updated = this.mapRowToUser(data);
    return this.populateReferralDetails(updated);
  }

  async getAllUsers(): Promise<User[]> {
    const { data, error } = await this.client
      .from('users')
      .select('*')
      .order('balance', { ascending: false });

    if (error) {
      console.error('Error fetching all users from Supabase:', error);
      throw error;
    }

    const users = (data || []).map((row) => this.mapRowToUser(row));
    return this.populateReferralDetailsForList(users);
  }

  async deleteUser(telegramId: string): Promise<void> {
    const { error } = await this.client
      .from('users')
      .delete()
      .eq('telegram_id', telegramId);

    if (error) {
      console.error('Error deleting user from Supabase:', error);
      throw error;
    }
  }

  async getReferredFriends(telegramId: string): Promise<User[]> {
    const { data, error } = await this.client
      .from('users')
      .select('*')
      .eq('referred_by_id', telegramId);

    if (error) {
      console.error('Error fetching referred friends from Supabase:', error);
      throw error;
    }

    const users = (data || []).map((row) => this.mapRowToUser(row));
    return Promise.all(users.map((u) => this.populateReferralDetails(u)));
  }
}
