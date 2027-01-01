import { USE_SUPABASE } from '../config.js';

let storePromise = null;

export async function getStore() {
  if (!storePromise) {
    storePromise = USE_SUPABASE
      ? import('./supabaseStore.js').then((m) => m.createSupabaseStore())
      : import('./sqliteStore.js').then((m) => m.createSqliteStore());
  }
  return storePromise;
}

export const ACTIVE_DATABASE = USE_SUPABASE ? 'supabase' : 'sqlite';
