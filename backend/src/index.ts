import { app } from './server/server';
import { startBot } from './bot/bot';
import { config } from './config';

const PORT = config.PORT;

// 1. Start the API Server
const server = app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`  TON Clicker Server running on http://localhost:${PORT}`);
  console.log(`  Environment: ${config.NODE_ENV}`);
  console.log(`  Local InitData Bypass: ${config.BYPASS_INIT_DATA_VAL_LOCAL}`);
  console.log(`====================================================`);
});

// 2. Start the Telegram Bot
startBot();

// Graceful Shutdown
process.on('SIGTERM', () => {
  console.log('[Shutdown] SIGTERM received. Closing resources...');
  server.close(() => {
    console.log('[Shutdown] Server closed.');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('[Shutdown] SIGINT received. Closing resources...');
  server.close(() => {
    console.log('[Shutdown] Server closed.');
    process.exit(0);
  });
});
