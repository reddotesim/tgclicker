import { User } from '../shared/types';

export interface IDatabase {
  getUser(telegramId: string): Promise<User | null>;
  createUser(user: Omit<User, 'id'>): Promise<User>;
  /**
   * Directly updates user balance on the server, taking into account clicks submitted.
   * Clicks must be validated server-side.
   */
  updateBalance(telegramId: string, clicks: number, boosterActive: boolean): Promise<User>;
  saveAdView(telegramId: string, type: string): Promise<void>;
  getLeaderboard(): Promise<User[]>;
  /**
   * Deducts cost and updates upgrade levels for the user.
   */
  buyUpgrade(telegramId: string, upgradeId: string): Promise<User>;
  /**
   * Sets the booster expiration timestamp for the user.
   */
  activateBooster(telegramId: string, durationMs: number): Promise<User>;
  /**
   * Save user state updates directly.
   */
  updateUser(telegramId: string, updates: Partial<User>): Promise<User>;
  /**
   * Retrieve all users in the database (for admin panel).
   */
  getAllUsers(): Promise<User[]>;
  /**
   * Permanently delete a user from the database.
   */
  deleteUser(telegramId: string): Promise<void>;
  /**
   * Retrieve all players referred by a specific telegram ID.
   */
  getReferredFriends(telegramId: string): Promise<User[]>;
}
