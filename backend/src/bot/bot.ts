import { Bot, InlineKeyboard } from 'grammy';
import { db } from '../db';
import { config } from '../config';

let bot: Bot | null = null;

if (config.TELEGRAM_BOT_TOKEN) {
  bot = new Bot(config.TELEGRAM_BOT_TOKEN);

  bot.command('start', async (ctx) => {
    const from = ctx.from;
    if (!from) return;

    const telegramId = from.id.toString();
    const username = from.username;
    const firstName = from.first_name;

    try {
      // 1. Provision user profile if they don't exist
      let user = await db.getUser(telegramId);
      if (!user) {
        const startPayload = ctx.match || '';
        let referredById: string | null = null;
        if (typeof startPayload === 'string' && startPayload.startsWith('ref_')) {
          const referrerId = startPayload.substring(4);
          if (referrerId !== telegramId) {
            referredById = referrerId;
          }
        }

        user = await db.createUser({
          telegramId,
          username,
          firstName,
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
        console.log(`[Bot] Provisioned new user profile: ${telegramId} (${username || 'no-username'}) referred by: ${referredById || 'none'}`);
      } else {
        console.log(`[Bot] Returning user logged in: ${telegramId}`);
      }

      // 2. Build the inline web app launch keyboard
      const webAppUrl = config.FRONTEND_URL;
      const keyboard = new InlineKeyboard().webApp('Launch Game ⚡', webAppUrl);

      await ctx.reply(
        `👋 *Welcome to TG Clicker, ${firstName || 'Champion'}!*\n\n` +
        `Tap, earn, and build your mining farm to gather passive income! 🚀\n\n` +
        `*Key Features:*\n` +
        `⚡ *Multitap:* Upgrade your click power to earn faster\n` +
        `⛏️ *Mining Farms:* Gather passive income even while offline\n` +
        `📺 *5x Booster:* Watch rewarded video ads to unlock a 5x boost for 10 minutes!\n\n` +
        `Tap the button below to launch the game! 👇`,
        {
          reply_markup: keyboard,
          parse_mode: 'Markdown',
        }
      );
    } catch (error) {
      console.error('[Bot Start Command Error]', error);
      await ctx.reply('⚠️ Failed to launch game session. Please try again later.');
    }
  });

  bot.catch((err) => {
    console.error(`[Bot Error Handler] Error occurred in bot:`, err.error);
  });
}

export function startBot() {
  if (bot) {
    console.log('[Bot] Starting Telegram bot listener...');
    // Start bot in the background asynchronously
    bot.start({
      onStart: (botInfo) => {
        console.log(`[Bot] Bot started successfully. Connected as @${botInfo.username}`);
      },
    }).catch((err) => {
      console.error('[Bot] Crash detected on bot start:', err.message);
    });
  } else {
    console.warn('[Bot] TELEGRAM_BOT_TOKEN is missing. Telegram bot listener is disabled.');
  }
}
