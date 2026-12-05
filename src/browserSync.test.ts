import { expect, it } from 'vitest';
import { flushBrowserDraft, hasPendingBrowserDraft, saveBrowserDraft } from './browserSync';
import { createEmptyCharacter } from './model';
import { characterSlots, createCharacterSlot, readActiveSlot, readCharacter, setActiveSlot, writeCharacter } from './storage';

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

it('conserva la ficha original, recuerda el personaje activo y limita la lista a diez', () => {
  const storage = fakeStorage();
  writeCharacter(storage, { ...createEmptyCharacter(), name: 'Ficha original' });
  for (let slot = 2; slot <= 10; slot++) expect(createCharacterSlot(storage)).toBe(slot);
  expect(createCharacterSlot(storage)).toBeNull();
  expect(characterSlots(storage)).toHaveLength(10);
  expect(readCharacter(storage).name).toBe('Ficha original');
  expect(readCharacter(storage, 10).name).toBe('');
  setActiveSlot(storage, 10);
  expect(readActiveSlot(storage)).toBe(10);
});

it('sincroniza cada personaje en su propia posición', async () => {
  const storage = fakeStorage();
  const base = createEmptyCharacter();
  saveBrowserDraft(storage, { ...base, name: 'Primera' }, 1);
  saveBrowserDraft(storage, { ...base, name: 'Segunda' }, 2);
  const sent: [number, string][] = [];
  await flushBrowserDraft(storage, async (character, slot) => { sent.push([slot, character.name]); });
  expect(sent).toEqual([[1, 'Primera'], [2, 'Segunda']]);
  expect(hasPendingBrowserDraft(storage)).toBe(false);
});
