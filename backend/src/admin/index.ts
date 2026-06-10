import express from 'express';
import cors from 'cors';
import path from 'path';
import { exec } from 'child_process';
import { db } from '../db';

// Enforce that the admin server is ONLY run via the corresponding startup application (start.bat)
if (process.env.RUNNING_FROM_START_APP !== 'true') {
  console.error('\n======================================================================');
  console.error('❌ ERROR: Access Denied.');
  console.error('The Admin Panel can ONLY be started via the startup application');
  console.error('(start.bat) located in the top-level directory of this project.');
  console.error('======================================================================\n');
  process.exit(1);
}

const app = express();
const PORT = 8889;

// Enable CORS for loopback
app.use(cors({
  origin: '*',
  credentials: true,
}));

app.use(express.json());

// Serve static admin dashboard files
app.use(express.static(path.join(__dirname, 'public')));

/**
 * GET /api/admin/users - List all users in database
 */
app.get('/api/admin/users', async (req, res) => {
  try {
    const users = await db.getAllUsers();
    res.json(users);
  } catch (error: any) {
    console.error('[Admin API] Error fetching users:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

/**
 * POST /api/admin/users/:telegramId - Update specific user stats
 */
app.post('/api/admin/users/:telegramId', async (req, res) => {
  try {
    const { telegramId } = req.params;
    const updates = req.body;

    if (!updates || typeof updates !== 'object') {
      return res.status(400).json({ error: 'Body must be an update object' });
    }

    // Clean updates before writing (only allow standard fields)
    const cleanUpdates: any = {};
    if (updates.balance !== undefined) cleanUpdates.balance = Number(updates.balance);
    if (updates.clickPower !== undefined) cleanUpdates.clickPower = Number(updates.clickPower);
    if (updates.passiveIncomePerHour !== undefined) cleanUpdates.passiveIncomePerHour = Number(updates.passiveIncomePerHour);
    if (updates.flaggedAsCheater !== undefined) cleanUpdates.flaggedAsCheater = Boolean(updates.flaggedAsCheater);
    if (updates.boosterExpiresAt !== undefined) {
      cleanUpdates.boosterExpiresAt = updates.boosterExpiresAt === null ? null : String(updates.boosterExpiresAt);
    }
    
    if (updates.upgrades !== undefined && typeof updates.upgrades === 'object') {
      cleanUpdates.upgrades = updates.upgrades;
    }

    const updatedUser = await db.updateUser(telegramId, cleanUpdates);
    console.log(`[Admin Panel] Updated user ${telegramId}:`, cleanUpdates);
    res.json(updatedUser);
  } catch (error: any) {
    console.error('[Admin API] Error updating user:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

/**
 * DELETE /api/admin/users/:telegramId - Delete a user profile
 */
app.delete('/api/admin/users/:telegramId', async (req, res) => {
  try {
    const { telegramId } = req.params;
    await db.deleteUser(telegramId);
    console.log(`[Admin Panel] Permanently deleted user ${telegramId}`);
    res.json({ success: true });
  } catch (error: any) {
    console.error('[Admin API] Error deleting user:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

// Fallback to index.html for SPA static routing if any
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Helper to open the browser in default window
function openBrowser(url: string) {
  const startCmd = process.platform === 'win32' ? 'start' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  exec(`${startCmd} ${url}`, (err) => {
    if (err) {
      console.warn(`[Admin Panel] Note: could not auto-open browser automatically:`, err.message);
    }
  });
}

// Bind strictly to local loopback 127.0.0.1 for local-only security
app.listen(PORT, '127.0.0.1', () => {
  console.log(`====================================================`);
  console.log(`  TG Clicker LOCAL ADMIN PANEL running on:`);
  console.log(`  👉 http://localhost:${PORT}`);
  console.log(`  Bound strictly to loopback (127.0.0.1) for safety.`);
  console.log(`====================================================`);

  // Automatically open browser window to the admin panel
  openBrowser(`http://localhost:${PORT}`);
});
export { app as adminApp };
