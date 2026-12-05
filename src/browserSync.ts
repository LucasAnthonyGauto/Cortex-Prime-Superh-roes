import { saveBrowserSheet } from './campaignApi';
import type { Character } from './model';
import { CHARACTER_SLOTS, readCharacter, writeCharacter } from './storage';

const PENDING_KEY = 'cortex-browser-sheet-pending';
const pendingKey = (slot: number) => slot === 1 ? PENDING_KEY : `${PENDING_KEY}:${slot}`;
let syncing: Promise<void> | undefined;

export function saveBrowserDraft(storage: Storage, character: Character, slot = 1) {
  writeCharacter(storage, character, slot);
  storage.setItem(pendingKey(slot), crypto.randomUUID());
}

export function syncPendingBrowserDraft(): Promise<void> {
  return syncing ??= flushBrowserDraft(localStorage, saveBrowserSheet).finally(() => { syncing = undefined; });
}

export function hasPendingBrowserDraft(storage: Pick<Storage, 'getItem'>) {
  return CHARACTER_SLOTS.some((slot) => storage.getItem(pendingKey(slot)) !== null);
}

// Only clear the exact revision sent. Keep a newer or failed draft for the next sync.
export async function flushBrowserDraft(
  storage: Pick<Storage, 'getItem' | 'removeItem'>,
  send: (character: Character, slot: number) => Promise<void>,
) {
  let failed = false;
  for (const slot of CHARACTER_SLOTS) {
    const key = pendingKey(slot);
    try {
      let pending = storage.getItem(key);
      while (pending !== null) {
        await send(readCharacter(storage, slot), slot);
        if (storage.getItem(key) === pending) storage.removeItem(key);
        pending = storage.getItem(key);
      }
    } catch {
      failed = true;
    }
  }
  if (failed) throw new Error('Al menos una ficha quedó pendiente de sincronizar.');
}
