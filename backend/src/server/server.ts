import express from 'express';
import cors from 'cors';
import { db } from '../db';
import { authMiddleware } from './middleware/auth';
import { config } from '../config';

const app = express();

app.use(cors({
  origin: [config.FRONTEND_URL, 'http://localhost:8888'],
  credentials: true,
}));

app.use(express.json());

// Max clicks per second allowed (Standard cheat limit: 12 clicks/sec)
const MAX_CLICKS_PER_SECOND = 12;

// Healthcheck
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// All gameplay endpoints require authentication and initialization data validation
app.use('/api', authMiddleware);

/**
 * GET /api/me - Retrieve current user state. Auto-provisions the user if they don't exist.
 */
app.get('/api/me', async (req, res) => {
  try {
    const tgUser = req.telegramUser!;
    let user = await db.getUser(tgUser.telegramId);

    if (!user) {
      // Register user on first access
      console.log(`[Server] Dynamic registration for user: ${tgUser.telegramId}`);

      let referredById: string | null = null;
      if (tgUser.startParam && tgUser.startParam.startsWith('ref_')) {
        const referrerId = tgUser.startParam.substring(4); // remove 'ref_'
        // Manipulation proof: user CANNOT refer themselves!
        if (referrerId !== tgUser.telegramId) {
          referredById = referrerId;
          console.log(`[Server] User ${tgUser.telegramId} referred by user ${referredById}`);
        }
      }

      user = await db.createUser({
        telegramId: tgUser.telegramId,
        username: tgUser.username,
        firstName: tgUser.firstName,
        balance: 0,
        passiveIncomePerHour: 0,
        clickPower: 1,
        lastSyncAt: new Date().toISOString(),
        boosterExpiresAt: null,
        upgrades: {},
        flaggedAsCheater: false,
        referredById,
        clicksCount: 0,
      });
    }

    res.json(user);
  } catch (error: any) {
    console.error('Error fetching user:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

/**
 * GET /api/friends - Retrieve list of referred friends for the current user.
 */
app.get('/api/friends', async (req, res) => {
  try {
    const tgUser = req.telegramUser!;
    const friends = await db.getReferredFriends(tgUser.telegramId);

    // Return friends list with only public/safe fields
    const responseList = friends.map((user) => ({
      telegramId: user.telegramId,
      username: user.username || 'Anonymous',
      firstName: user.firstName || 'Clicker',
      balance: user.balance,
      clicksCount: user.clicksCount,
      flaggedAsCheater: user.flaggedAsCheater,
    }));

    res.json(responseList);
  } catch (error: any) {
    console.error('Error fetching referred friends:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

/**
 * POST /api/clicks - Synchronize manual clicking counts.
 * Body: { clicks: number, durationMs: number }
 */
app.post('/api/clicks', async (req, res) => {
  try {
    const tgUser = req.telegramUser!;
    const { clicks, durationMs } = req.body;

    if (typeof clicks !== 'number' || typeof durationMs !== 'number') {
      return res.status(400).json({ error: 'Invalid payload: clicks and durationMs are required numeric values.' });
    }

    let user = await db.getUser(tgUser.telegramId);
    if (!user) {
      return res.status(404).json({ error: 'User not found. Run GET /api/me first.' });
    }

    // If already flagged, skip adding points but return user state
    if (user.flaggedAsCheater) {
      return res.json(user);
    }

    // --- CHEAT / AUTO-CLICKER DETECTION ---
    const seconds = durationMs / 1000;
    
    // 1. Enforce a minimum interval size (prevent micro-spamming endpoints)
    if (durationMs < 900) {
      console.warn(`[Security] User ${tgUser.telegramId} submitted clicks too rapidly (duration: ${durationMs}ms)`);
      user = await db.updateUser(tgUser.telegramId, { flaggedAsCheater: true });
      return res.status(400).json({ error: 'Suspicious click sync frequency. Flagged.', user });
    }

    // 2. Validate clicks per second rate
    const clickRate = clicks / seconds;
    if (clickRate > MAX_CLICKS_PER_SECOND) {
      console.warn(`[Security] User ${tgUser.telegramId} exceeded maximum click rate limit: ${clickRate.toFixed(2)}/sec`);
      user = await db.updateUser(tgUser.telegramId, { flaggedAsCheater: true });
      return res.status(400).json({ error: 'Tap limit exceeded. User flagged for review.', user });
    }

    // Determine if booster is currently active server-side
    const isBoosterActive =
      user.boosterExpiresAt !== null && new Date(user.boosterExpiresAt) > new Date();

    // 3. Update balance securely
    user = await db.updateBalance(tgUser.telegramId, clicks, isBoosterActive);
    res.json(user);
  } catch (error: any) {
    console.error('Error syncing clicks:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

/**
 * POST /api/upgrades - Purchase a shop upgrade.
 * Body: { upgradeId: string }
 */
app.post('/api/upgrades', async (req, res) => {
  try {
    const tgUser = req.telegramUser!;
    const { upgradeId } = req.body;

    if (!upgradeId || typeof upgradeId !== 'string') {
      return res.status(400).json({ error: 'upgradeId is required.' });
    }

    const user = await db.getUser(tgUser.telegramId);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    if (user.flaggedAsCheater) {
      return res.status(403).json({ error: 'Access denied: Flagged accounts cannot perform purchases.' });
    }

    const updatedUser = await db.buyUpgrade(tgUser.telegramId, upgradeId);
    res.json(updatedUser);
  } catch (error: any) {
    console.error('Error buying upgrade:', error);
    res.status(400).json({ error: error.message || 'Failed to buy upgrade' });
  }
});

/**
 * POST /api/ads/complete - Handles rewarded video ad completion to unlock 5x booster for 10 minutes.
 * Body: { type: string }
 */
app.post('/api/ads/complete', async (req, res) => {
  try {
    const tgUser = req.telegramUser!;
    const { type } = req.body;

    const adType = type || 'rewarded_booster';
    await db.saveAdView(tgUser.telegramId, adType);

    // Unlocks 5x multiplier for 10 minutes (600,000 ms)
    const updatedUser = await db.activateBooster(tgUser.telegramId, 10 * 60 * 1000);
    
    console.log(`[Ad System] User ${tgUser.telegramId} unlocked 5x booster for 10 minutes.`);
    res.json(updatedUser);
  } catch (error: any) {
    console.error('Error completing ad view:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

/**
 * GET /api/leaderboard - Get top clicker list.
 */
app.get('/api/leaderboard', async (req, res) => {
  try {
    const list = await db.getLeaderboard();
    // Return leaderboard lists, returning only public fields
    const responseList = list.map((user) => ({
      telegramId: user.telegramId,
      username: user.username || 'Anonymous',
      firstName: user.firstName || 'Clicker',
      balance: user.balance,
      passiveIncomePerHour: user.passiveIncomePerHour,
    }));
    res.json(responseList);
  } catch (error: any) {
    console.error('Error fetching leaderboard:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

export { app };
