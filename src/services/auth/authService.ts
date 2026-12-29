import { supabase } from '../../lib/supabaseClient';
import type { Department, Profile, UserRole } from '../../types/entities';
import { ValidationError } from '../../data/errors';
import { createLogger } from '../../utils/logger';

const logger = createLogger('AuthService');

/** Role values as stored in the database. MKT is stored as 'admin' so the
 * older SQL functions / Edge Functions that check role = 'admin' keep
 * working unchanged. 'user' is the pre-roles-update value for read-only
 * accounts. */
type DbRole = 'admin' | 'hr' | 'manager' | 'staff' | 'bod' | 'user';

interface ProfileRow {
  id: string;
  email: string;
  display_name: string;
  role: DbRole;
  department: string | null;
  pic: string | null;
  gift_picker?: boolean | null;
  created_at: string;
}

const DB_ROLE_FROM_APP: Record<UserRole, DbRole> = { mkt: 'admin', hr: 'hr', manager: 'manager', staff: 'staff', bod: 'bod' };

function asDepartment(v: string | null): Department | undefined {
  return v === 'COM' || v === 'OPS' ? v : undefined;
}

/** Tolerates rows written before the roles update: 'user' becomes staff
 * (COM), and a 'manager' with no department (the old "can edit" role)
 * becomes MKT so nobody silently loses access. */
export function profileFromRow(r: ProfileRow): Profile {
  let role: UserRole;
  let department = asDepartment(r.department);
  switch (r.role) {
    case 'admin': role = 'mkt'; break;
    case 'hr': role = 'hr'; break;
    case 'bod': role = 'bod'; break;
    case 'manager':
      role = department ? 'manager' : 'mkt';
      break;
    default:
      role = 'staff';
      department = department ?? 'COM';
  }
  const giftPicker = (role === 'manager' || role === 'staff') && !!r.gift_picker;
  return { id: r.id, email: r.email, displayName: r.display_name, role, department, pic: r.pic ?? undefined, giftPicker, createdAt: r.created_at };
}

/** Password given to new accounts and set by the "Reset mật khẩu" button. */
export const DEFAULT_PASSWORD = '12345678';

export interface AccountInput {
  email: string;
  displayName: string;
  role: UserRole;
  department?: Department;
  pic?: string;
}

export const authService = {
  async login(email: string, password: string): Promise<Profile> {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      logger.error('Supabase login error', error);
      throw new ValidationError(error.message || 'Invalid email or password');
    }
    if (!data.user) throw new ValidationError('Invalid email or password');

    try {
      const profile = await authService.getProfileOrThrow(data.user.id);
      logger.info('User logged in', { email });
      return profile;
    } catch (err) {
      await supabase.auth.signOut();
      throw err;
    }
  },

  async logout(): Promise<void> {
    await supabase.auth.signOut();
  },

  async getProfile(userId: string): Promise<Profile | null> {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
    if (error) {
      logger.error('Failed to fetch profile (likely an RLS/permissions issue)', error);
      return null;
    }
    if (!data) return null;
    return profileFromRow(data as ProfileRow);
  },

  /** Same as getProfile but throws with the real Supabase error message
   * instead of swallowing it — used right after login so failures are
   * diagnosable instead of showing a generic "no profile" message. */
  async getProfileOrThrow(userId: string): Promise<Profile> {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
    if (error) throw new ValidationError(`Profile lookup failed: ${error.message}`);
    if (!data) throw new ValidationError('Your account has no profile set up — contact an admin.');
    return profileFromRow(data as ProfileRow);
  },

  /** Returns the current session's profile, or null if not logged in. */
  async getCurrentProfile(): Promise<Profile | null> {
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user.id;
    if (!userId) return null;
    return authService.getProfile(userId);
  },

  /** Admin-only: creates a login for a new team member via the
   * `create-user` Edge Function (which holds the service role key server
   * side — this can never be done safely from browser code directly). */
  async createUser(input: AccountInput): Promise<void> {
    await authService.callAdminFunction({
      action: 'create',
      email: input.email,
      password: DEFAULT_PASSWORD,
      displayName: input.displayName,
      role: DB_ROLE_FROM_APP[input.role],
      department: input.role === 'manager' || input.role === 'staff' ? input.department ?? null : null,
      pic: input.role === 'staff' ? input.pic?.trim() || null : null,
    });
  },

  /** MKT-only: puts the account back on the default password. */
  async resetPasswordToDefault(userId: string): Promise<void> {
    await authService.resetPassword(userId, DEFAULT_PASSWORD);
  },

  /** Admin-only: sets a new password for another user's account. */
  async resetPassword(userId: string, newPassword: string): Promise<void> {
    await authService.callAdminFunction({ action: 'resetPassword', userId, newPassword });
  },

  /** Admin-only: permanently deletes a user's login + profile. */
  async deleteUser(userId: string): Promise<void> {
    await authService.callAdminFunction({ action: 'delete', userId });
  },

  async callAdminFunction(body: Record<string, unknown>): Promise<void> {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) throw new ValidationError('Not authenticated');

    const { data, error } = await supabase.functions.invoke('create-user', {
      body,
      headers: { Authorization: `Bearer ${token}` },
    });
    if (error) {
      // supabase-js's generic "Edge Function returned a non-2xx status
      // code" hides the real reason — the function's actual JSON error
      // body is on error.context (a Response), so read it for the
      // specific message before falling back to the generic one.
      const context = (error as { context?: Response }).context;
      let detail: string | null = null;
      if (context && typeof context.json === 'function') {
        try {
          const body = await context.json();
          detail = body?.error ?? null;
        } catch {
          // context wasn't valid JSON — ignore and fall back below
        }
      }
      logger.error('Edge Function call failed', { error, detail });
      throw new ValidationError(detail ?? error.message ?? 'Request failed');
    }
    if (data?.error) throw new ValidationError(data.error);
  },

  async listProfiles(): Promise<Profile[]> {
    const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: true });
    if (error) throw new ValidationError(error.message);
    return (data as ProfileRow[]).map(profileFromRow);
  },

  /** Changes role / department / PIC together (managers and staff need a
   * department; only staff carry a PIC code). */
  async updateAccess(userId: string, input: { role: UserRole; department?: Department; pic?: string; giftPicker?: boolean }): Promise<void> {
    const needsDept = input.role === 'manager' || input.role === 'staff';
    if (needsDept && !input.department) throw new ValidationError('Manager và Staff cần chọn Department (COM hoặc OPS).');
    const { error } = await supabase.from('profiles').update({
      role: DB_ROLE_FROM_APP[input.role],
      department: needsDept ? input.department : null,
      pic: input.role === 'staff' ? input.pic?.trim() || null : null,
      // The database trigger refuses a 4th picker in a department.
      gift_picker: needsDept && !!input.giftPicker,
    }).eq('id', userId);
    if (error) throw new ValidationError(error.message);
  },
};
