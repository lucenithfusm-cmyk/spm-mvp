import { createClient } from 'npm:@supabase/supabase-js@2.119.0';
import { createHandler } from './handler.mjs';

const url = Deno.env.get('SUPABASE_URL') || '';
const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const expected = 'https://jogirmziqjlsttbbarcx.supabase.co';
const db = url.replace(/\/$/, '') === expected && key ? createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
}) : null;

const handler = db ? createHandler({
  getUser: async (token: string) => {
    const { data, error } = await db.auth.getUser(token);
    return error ? null : data.user;
  },
  read: async (userId: string) => {
    const { data, error } = await db.rpc('spm_vitality_training_read', { p_user: userId });
    if (error) throw Error('storage_unavailable');
    return data;
  },
  write: async (userId: string, planId: string, revision: number, state: unknown) => {
    const { data, error } = await db.rpc('spm_vitality_training_write', {
      p_user: userId, p_plan: planId, p_revision: revision, p_state: state,
    });
    if (error) throw Error('storage_unavailable');
    return data;
  },
}) : () => Response.json({ error: 'vitality_unavailable' }, { status: 503, headers: { 'Cache-Control': 'private, no-store' } });

Deno.serve(handler);
