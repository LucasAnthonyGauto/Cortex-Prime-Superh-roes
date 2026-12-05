import { saveBrowserSheet } from './campaignApi';
import type { Character } from './model';
import { readCharacter, writeCharacter } from './storage';

const PENDING_KEY = 'cortex-browser-sheet-pending';
let syncing: Promise<void> | undefined;

export function saveBrowserDraft(storage: Storage, character: Character) {
  writeCharacter(storage, character);
  storage.setItem(PENDING_KEY, crypto.randomUUID());
}

export function syncPendingBrowserDraft(): Promise<void> {
  return syncing ??= flushBrowserDraft(localStorage, saveBrowserSheet).finally(() => { syncing = undefined; });
}

export function hasPendingBrowserDraft(storage: Pick<Storage, 'getItem'>) {
  return storage.getItem(PENDING_KEY) !== null;
}

// Only clear the exact revision sent. Keep a newer or failed draft for the next sync.
export async function flushBrowserDraft(
  storage: Pick<Storage, 'getItem' | 'removeItem'>,
  send: (character: Character) => Promise<void>,
) {
  let pending = storage.getItem(PENDING_KEY);
  while (pending !== null) {
    await send(readCharacter(storage));
    if (storage.getItem(PENDING_KEY) === pending) storage.removeItem(PENDING_KEY);
    pending = storage.getItem(PENDING_KEY);
  }
}
