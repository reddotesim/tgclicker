import { IDatabase } from './database.interface';
import { LocalDatabase } from './local.db';
import { SupabaseDatabase } from './supabase.db';
import { config } from '../config';

let dbInstance: IDatabase;

if (config.SUPABASE_URL && config.SUPABASE_SERVICE_ROLE_KEY) {
  console.log('[Database] Initializing Supabase database provider.');
  dbInstance = new SupabaseDatabase();
} else {
  console.log('[Database] Supabase credentials missing. Falling back to local file database.');
  dbInstance = new LocalDatabase();
}

export const db = dbInstance;
export * from './database.interface';
export * from '../shared/types';
