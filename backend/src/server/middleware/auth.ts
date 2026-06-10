import { Request, Response, NextFunction } from 'express';
import { verifyTelegramInitData } from '../../utils/security';
import { config } from '../../config';

// Define the mock user for local browser testing
export const MOCK_TELEGRAM_USER = {
  telegramId: '8888',
  username: 'test_user_8888',
  firstName: 'Test User 8888',
};

// Extend Express Request types inline
declare global {
  namespace Express {
    interface Request {
      telegramUser?: {
        telegramId: string;
        username?: string;
        firstName?: string;
        startParam?: string;
      };
    }
  }
}

export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'] || req.headers['x-telegram-init-data'];
  const initDataRaw = Array.isArray(authHeader) ? authHeader[0] : (authHeader as string | undefined);

  const isLocalDev = config.NODE_ENV === 'development';
  const allowBypass = config.BYPASS_INIT_DATA_VAL_LOCAL && isLocalDev;

  if (!initDataRaw) {
    if (allowBypass) {
      console.log('[Auth Middleware] Missing Authorization. Bypassing in local development with mock user.');
      req.telegramUser = {
        telegramId: (req.headers['x-mock-telegram-id'] as string) || MOCK_TELEGRAM_USER.telegramId,
        username: (req.headers['x-mock-username'] as string) || MOCK_TELEGRAM_USER.username,
        firstName: (req.headers['x-mock-first-name'] as string) || MOCK_TELEGRAM_USER.firstName,
        startParam: (req.query.startParam as string) || (req.headers['x-mock-start-param'] as string) || undefined,
      };
      return next();
    }
    return res.status(401).json({ error: 'Unauthorized: Missing initData.' });
  }

  const verifyResult = verifyTelegramInitData(initDataRaw, config.TELEGRAM_BOT_TOKEN);

  if (!verifyResult.isValid) {
    if (allowBypass) {
      console.log('[Auth Middleware] Invalid initData signature. Bypassing in local development with mock user.');
      req.telegramUser = {
        telegramId: (req.headers['x-mock-telegram-id'] as string) || MOCK_TELEGRAM_USER.telegramId,
        username: (req.headers['x-mock-username'] as string) || MOCK_TELEGRAM_USER.username,
        firstName: (req.headers['x-mock-first-name'] as string) || MOCK_TELEGRAM_USER.firstName,
        startParam: (req.query.startParam as string) || (req.headers['x-mock-start-param'] as string) || undefined,
      };
      return next();
    }
    return res.status(401).json({ error: 'Unauthorized: Invalid initData signature.' });
  }

  const userData = verifyResult.userData;
  if (!userData) {
    return res.status(401).json({ error: 'Unauthorized: User data missing in initData.' });
  }

  // Attach verified user info to request
  req.telegramUser = {
    telegramId: userData.id.toString(),
    username: userData.username,
    firstName: userData.first_name,
    startParam: verifyResult.startParam,
  };

  next();
}
