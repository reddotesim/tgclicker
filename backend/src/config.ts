import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config();
// Also load from root .env.local if present
dotenv.config({ path: path.resolve(__dirname, '../../.env.local') });

export const config = {
  PORT: parseInt(process.env.PORT || '5000', 10),
  NODE_ENV: process.env.NODE_ENV || 'development',
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN || '',
  BYPASS_INIT_DATA_VAL_LOCAL: process.env.BYPASS_INIT_DATA_VAL_LOCAL === 'true',
  SUPABASE_URL: process.env.SUPABASE_URL || '',
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:5173',
};
