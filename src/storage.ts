import { createEmptyCharacter, validateCharacter } from './model';
import type { Character } from './model';

const STORAGE_KEY = 'mundo-super-heroes:character:v1';
const ACTIVE_SLOT_KEY = 'cortex-active-character';
export const CHARACTER_LIMIT = 10;
export const CHARACTER_SLOTS = Array.from({ length: CHARACTER_LIMIT }, (_, index) => index + 1);

function slotKey(slot: number) {
  if (!CHARACTER_SLOTS.includes(slot)) throw new Error('La ficha debe estar entre 1 y 10.');
  return slot === 1 ? STORAGE_KEY : `${STORAGE_KEY}:${slot}`;
}

export function readCharacter(storage: Pick<Storage, 'getItem'>, slot = 1): Character {
  const stored = storage.getItem(slotKey(slot));
  return stored === null ? createEmptyCharacter() : validateCharacter(JSON.parse(stored));
}

export function writeCharacter(storage: Pick<Storage, 'setItem'>, character: Character, slot = 1) {
  storage.setItem(slotKey(slot), JSON.stringify(character));
}

export function characterSlots(storage: Pick<Storage, 'getItem'>): number[] {
  return CHARACTER_SLOTS.filter((slot) => slot === 1 || storage.getItem(slotKey(slot)) !== null);
}

export function readActiveSlot(storage: Pick<Storage, 'getItem'>): number {
  const slot = Number(storage.getItem(ACTIVE_SLOT_KEY));
  return characterSlots(storage).includes(slot) ? slot : 1;
}

export function setActiveSlot(storage: Pick<Storage, 'setItem'>, slot: number) {
  if (!CHARACTER_SLOTS.includes(slot)) throw new Error('La ficha debe estar entre 1 y 10.');
  storage.setItem(ACTIVE_SLOT_KEY, String(slot));
}

export function createCharacterSlot(storage: Pick<Storage, 'getItem' | 'setItem'>): number | null {
  const used = characterSlots(storage);
  const slot = CHARACTER_SLOTS.find((number) => !used.includes(number));
  if (slot === undefined) return null;
  writeCharacter(storage, createEmptyCharacter(), slot);
  return slot;
}
