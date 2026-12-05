import { expect, it } from 'vitest';
import { flushBrowserDraft, hasPendingBrowserDraft, saveBrowserDraft } from './browserSync';
import { createEmptyCharacter } from './model';

function fakeStorage(): Storage {
  const state = new Map<string, string>();
  return {
    get length() { return state.size; },
    getItem: (key) => state.get(key) ?? null,
    setItem: (key, value) => { state.set(key, value); },
    removeItem: (key) => { state.delete(key); },
    key: (index) => [...state.keys()][index] ?? null,
    clear: () => { state.clear(); },
  };
}

it('reintenta un guardado pendiente y conserva los cambios hechos mientras sincroniza', async () => {
  const storage = fakeStorage();
  const base = createEmptyCharacter();
  saveBrowserDraft(storage, { ...base, name: 'Antes' });
  await expect(flushBrowserDraft(storage, async () => { throw new Error('Sin conexión'); })).rejects.toThrow();
  expect(hasPendingBrowserDraft(storage)).toBe(true);
  const received: string[] = [];
  await flushBrowserDraft(storage, async (character) => {
    received.push(character.name);
    if (character.name === 'Antes') saveBrowserDraft(storage, { ...base, name: 'Después' });
  });
  expect(received).toEqual(['Antes', 'Después']);
  expect(hasPendingBrowserDraft(storage)).toBe(false);
});
