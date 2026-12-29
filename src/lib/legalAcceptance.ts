import type { User } from '@supabase/supabase-js';
import { supabase } from './supabase';

export const legalPolicyVersion = '2026-12-29-v1';

async function insertAcceptance(userId: string, privacyVersion: string, termsVersion: string) {
  if (!supabase) return new Error('Supabase is not configured');
  const { error } = await supabase.from('legal_acceptances').insert({
    user_id: userId,
    privacy_version: privacyVersion,
    terms_version: termsVersion,
  });
  // Existing rows are immutable; a duplicate acceptance for the same versions is already satisfied.
  if (error?.code === '23505' || error?.code === '42P01' || error?.code === 'PGRST205') return null;
  return error;
}

/** Stores the versions accepted during registration after the user has a session. */
export async function recordLegalAcceptance(user: User) {
  const acceptance = user.user_metadata?.ocelwave_legal_acceptance as
    | { privacy_version?: unknown; terms_version?: unknown }
    | undefined;
  if (
    acceptance?.privacy_version !== legalPolicyVersion ||
    acceptance?.terms_version !== legalPolicyVersion
  ) return null;
  return insertAcceptance(user.id, legalPolicyVersion, legalPolicyVersion);
}

/** Used to obtain explicit acknowledgement from accounts created before the legal gate existed. */
export async function recordCurrentLegalAcceptance(user: User) {
  return insertAcceptance(user.id, legalPolicyVersion, legalPolicyVersion);
}
