import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import { validateCharacter } from './model';
import type { Character } from './model';

// Public browser credentials. Access to every row is enforced by Supabase Auth and RLS.
const url = import.meta.env.VITE_SUPABASE_URL ?? 'https://dekdygjitecatfyjzqvo.supabase.co';
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_9YXlFREs7SfipbGBDhVglQ_NqMAKNCi';
let client: SupabaseClient<CampaignDatabase> | undefined;
let browserClient: SupabaseClient<CampaignDatabase> | undefined;

export function campaignClient() {
  return client ??= createClient<CampaignDatabase>(url, key);
}

export async function saveBrowserSheet(character: Character, slot: number) {
  const db = browserClient ??= createClient<CampaignDatabase>(url, key, {
    auth: { storageKey: 'cortex-browser-session', detectSessionInUrl: false },
  });
  const { data, error } = await db.auth.getSession();
  if (error) throw error;

  if (!data.session) {
    const result = await db.auth.signInAnonymously();
    if (result.error) throw result.error;
  }
  const { error: saveError } = slot === 1
    ? await db.rpc('save_browser_character', { p_document: character })
    : await db.rpc('save_browser_character_slot', { p_slot: slot, p_document: character });
  if (saveError) throw saveError;
}

export type Membership = 'player' | 'admin';
export type CloudListItem = {
  id: string;
  owner_id: string;
  name: string | null;
  player_name: string | null;
  updated_at: string;
};
export type CloudSheet = {
  id: string;
  ownerId: string;
  character: Character;
  revision: number;
};

type CampaignDatabase = {
  public: {
    Tables: {
      campaign_members: {
        Row: { user_id: string; role: Membership };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      campaign_characters: {
        Row: CloudListItem & { document: unknown; revision: number };
        Insert: { document: Character };
        Update: { document: Character; revision: number };
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: {
      save_browser_character: { Args: { p_document: Character }; Returns: undefined };
      save_browser_character_slot: { Args: { p_slot: number; p_document: Character }; Returns: undefined };
    };
  };
};

const table = 'campaign_characters';

export async function loadCampaign(userId: string) {
  const db = campaignClient();
  const membership = await db.from('campaign_members').select('role').eq('user_id', userId).maybeSingle();
  if (membership.error) throw membership.error;
  const role = membership.data?.role;
  if (role !== 'player' && role !== 'admin') return null;
  const result = await db.from(table).select('id, owner_id, name, player_name, updated_at').order('updated_at', { ascending: false });
  if (result.error) throw result.error;
  return { role, characters: result.data };
}

export async function openCloudSheet(id: string): Promise<CloudSheet> {
  const { data, error } = await campaignClient().from(table).select('id, owner_id, document, revision').eq('id', id).single();
  if (error) throw error;
  return { id: data.id, ownerId: data.owner_id, character: validateCharacter(data.document), revision: data.revision };
}

export async function createCloudSheet(character: Character): Promise<CloudSheet> {
  const { data, error } = await campaignClient().from(table).insert({ document: character }).select('id, owner_id, revision').single();
  if (error) throw error;
  return { id: data.id, ownerId: data.owner_id, character, revision: data.revision };
}

export async function updateCloudSheet(id: string, revision: number, character: Character): Promise<number> {
  const { data, error } = await campaignClient().from(table)
    .update({ document: character, revision: revision + 1 }).eq('id', id).eq('revision', revision)
    .select('revision').maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('La ficha cambió en otra sesión o ya no podés editarla. Exportá una copia de tus cambios antes de volver a abrir la ficha.');
  return data.revision;
}
