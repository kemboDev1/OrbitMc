import { AppError } from './errors';
import { session } from './session';
import { requireSupabase } from '../lib/supabase';
import { tab } from '../lib/store';

const table = 'account_login_history';
const sessionKey = (userId: string) => `orbitmc:device-session:${userId}`;
const memorySessionIds = new Map<string, string>();
const endingSessionIds = new Set<string>();

export interface LoginHistoryEntry {
  id: string;
  user_id: string;
  device_name: string;
  user_agent: string;
  login_at: string;
  last_seen_at: string;
  logged_out_at: string | null;
}

function saveDeviceSessionId(userId: string, id: string): void {
  memorySessionIds.set(userId, id);
  try { tab?.setItem(sessionKey(userId), id); } catch { /* sessionStorage can be unavailable */ }
}

export function newDeviceSessionId(userId: string): string {
  const id = crypto.randomUUID();
  saveDeviceSessionId(userId, id);
  return id;
}

export function getDeviceSessionId(userId: string): string {
  try {
    const stored = tab?.getItem(sessionKey(userId));
    if (stored) {
      memorySessionIds.set(userId, stored);
      return stored;
    }
  } catch { /* use the in-memory id when storage is unavailable */ }
  const existing = memorySessionIds.get(userId);
  return existing ?? newDeviceSessionId(userId);
}

export function clearDeviceSessionId(userId: string): void {
  const id = memorySessionIds.get(userId);
  memorySessionIds.delete(userId);
  if (id) endingSessionIds.delete(id);
  try { tab?.removeItem(sessionKey(userId)); } catch { /* sessionStorage can be unavailable */ }
}

export function markLoginSessionEnding(id: string): void {
  endingSessionIds.add(id);
}

export function unmarkLoginSessionEnding(id: string): void {
  endingSessionIds.delete(id);
}

function deviceName(userAgent: string): string {
  const platform = /Android/i.test(userAgent) ? 'Android'
    : /iPhone|iPad|iPod/i.test(userAgent) ? 'iOS'
      : /Windows/i.test(userAgent) ? 'Windows'
        : /Macintosh|Mac OS/i.test(userAgent) ? 'macOS'
          : /Linux/i.test(userAgent) ? 'Linux' : 'Unknown device';
  const browser = /Edg\//i.test(userAgent) ? 'Edge'
    : /Firefox\//i.test(userAgent) ? 'Firefox'
      : /CriOS|Chrome\//i.test(userAgent) ? 'Chrome'
        : /Safari\//i.test(userAgent) ? 'Safari' : 'Browser';
  return `${platform} · ${browser}`;
}

async function insertLoginEntry(userId: string, id: string): Promise<void> {
  const userAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent.slice(0, 512);
  const { error } = await requireSupabase().from(table).insert({
    id,
    user_id: userId,
    device_name: deviceName(userAgent),
    user_agent: userAgent,
  });
  if (error) throw new AppError('err.backendUnavailable');
}

export async function recordNewLogin(userId: string, id: string): Promise<void> {
  await insertLoginEntry(userId, id);
}

export type LoginResumeStatus = 'active' | 'revoked' | 'untracked';

export async function resumeLogin(userId: string, id: string): Promise<LoginResumeStatus> {
  const client = requireSupabase();
  const { data, error } = await client.from(table).select('logged_out_at').eq('id', id).eq('user_id', userId).maybeSingle();
  if (error) throw new AppError('err.backendUnavailable');
  if (data?.logged_out_at) return 'revoked';
  if (!data) return 'untracked';
  const { error: updateError } = await client.from(table).update({ last_seen_at: new Date().toISOString() }).eq('id', id).eq('user_id', userId);
  if (updateError) throw new AppError('err.backendUnavailable');
  return 'active';
}

export async function loadLoginHistory(userId: string): Promise<LoginHistoryEntry[]> {
  const { data, error } = await requireSupabase()
    .from(table)
    .select('id, user_id, device_name, user_agent, login_at, last_seen_at, logged_out_at')
    .eq('user_id', userId)
    .order('login_at', { ascending: false })
    .limit(50);
  if (error) throw new AppError('err.backendUnavailable');
  return data as LoginHistoryEntry[];
}

export async function revokeLoginEntry(userId: string, id: string): Promise<void> {
  const { data, error } = await requireSupabase()
    .from(table)
    .update({ logged_out_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', userId)
    .is('logged_out_at', null)
    .select('id');
  if (error || !data?.length) throw new AppError('err.backendUnavailable');
}

export function watchLoginSession(
  userId: string,
  id: string | undefined,
  onRevoked: () => void,
  onError: (error: Error) => void,
): () => void {
  if (typeof id !== 'string') return () => undefined;
  const sessionId = id;
  const client = requireSupabase();
  let active = true;
  let checking = false;
  let interval = 0;
  const channel = client.channel(`account-session:${sessionId}`)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table, filter: `id=eq.${sessionId}` }, (event) => {
      const row = event.new as Pick<LoginHistoryEntry, 'logged_out_at'>;
      if (row.logged_out_at && !endingSessionIds.has(sessionId) && session.get()?.deviceSessionId === sessionId) void endRevokedSession();
    })
    .subscribe();

  const stop = () => {
    if (!active) return;
    active = false;
    window.clearInterval(interval);
    document.removeEventListener('visibilitychange', check);
    void channel.unsubscribe();
  };
  const fail = (error: unknown) => {
    stop();
    onError(error instanceof Error ? error : new Error('Account session check failed'));
  };
  const endRevokedSession = async () => {
    if (!active) return;
    stop();
    const { error } = await client.auth.signOut({ scope: 'local' });
    clearDeviceSessionId(userId);
    session.end();
    onRevoked();
    if (error) onError(new AppError('err.backendUnavailable'));
  };
  async function check() {
    if (!active || checking || document.visibilityState === 'hidden') return;
    checking = true;
    try {
      const { data, error } = await client.from(table).select('logged_out_at').eq('id', sessionId).eq('user_id', userId).maybeSingle();
      if (error) throw new AppError('err.backendUnavailable');
      if (!data) return;
      if (data.logged_out_at) {
        if (endingSessionIds.has(sessionId) || session.get()?.deviceSessionId !== sessionId) return;
        await endRevokedSession();
        return;
      }
      const { error: updateError } = await client.from(table).update({ last_seen_at: new Date().toISOString() }).eq('id', sessionId).eq('user_id', userId);
      if (updateError) throw new AppError('err.backendUnavailable');
    } catch (error) {
      fail(error);
    } finally {
      checking = false;
    }
  }

  document.addEventListener('visibilitychange', check);
  interval = window.setInterval(() => { void check(); }, 30_000);
  void check();
  return stop;
}
