export function getSupabaseUrl(): string {
  return process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? '';
}

export function getSupabaseAnonKey(): string {
  return process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '';
}

export function getAiDraftUrl(): string {
  return process.env.EXPO_PUBLIC_AI_DRAFT_URL?.trim() ?? '';
}

export function isSupabaseConfigured(): boolean {
  return Boolean(getSupabaseUrl() && getSupabaseAnonKey());
}

export function isAiDraftConfigured(): boolean {
  return Boolean(getAiDraftUrl() || isSupabaseConfigured());
}
