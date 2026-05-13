import { createClient } from '@supabase/supabase-js';
import { env } from '../env';

export function createDbClient() {
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY);
}

export function createDbAdminClient() {
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
}