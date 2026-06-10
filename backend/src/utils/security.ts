import crypto from 'crypto';

interface TelegramUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  is_premium?: boolean;
}

/**
 * Verifies the integrity of the Telegram Mini App initData.
 * Implements the standard Telegram signature verification algorithm using HMAC-SHA256.
 */
export function verifyTelegramInitData(
  initDataRaw: string,
  botToken: string
): { isValid: boolean; userData: TelegramUser | null; startParam?: string } {
  try {
    const params = new URLSearchParams(initDataRaw);
    const hash = params.get('hash');
    if (!hash) {
      return { isValid: false, userData: null };
    }

    // Sort parameters and build data-check-string
    const keys = Array.from(params.keys())
      .filter((k) => k !== 'hash')
      .sort();

    const dataCheckString = keys
      .map((k) => `${k}=${params.get(k)}`)
      .join('\n');

    // 1. Generate secret key using HMAC-SHA256 of botToken with "WebAppData" as key
    const secretKey = crypto
      .createHmac('sha256', 'WebAppData')
      .update(botToken)
      .digest();

    // 2. Generate hash of dataCheckString using secretKey
    const calculatedHash = crypto
      .createHmac('sha256', secretKey)
      .update(dataCheckString)
      .digest('hex');

    if (calculatedHash !== hash) {
      return { isValid: false, userData: null };
    }

    // 3. Optional: Validate freshness (must be signed within last 24 hours)
    const authDate = parseInt(params.get('auth_date') || '0', 10);
    const nowInSeconds = Math.floor(Date.now() / 1000);
    const timeDelta = nowInSeconds - authDate;
    
    // Accept up to 24 hours of drift
    if (timeDelta < -60 || timeDelta > 86400) {
      console.warn(`[Security] InitData timestamp is expired or invalid. Drift: ${timeDelta}s`);
      return { isValid: false, userData: null };
    }

    const userRaw = params.get('user');
    const userData: TelegramUser | null = userRaw ? JSON.parse(userRaw) : null;
    const startParam = params.get('start_param') || undefined;

    return { isValid: true, userData, startParam };
  } catch (error) {
    console.error('[Security] Error during initData verification:', error);
    return { isValid: false, userData: null };
  }
}
