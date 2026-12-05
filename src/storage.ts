import { createEmptyCharacter, validateCharacter } from './model';
import type { Character } from './model';

const STORAGE_KEY = 'mundo-super-heroes:character:v1';

export function readCharacter(storage: Pick<Storage, 'getItem'>): Character {
  const stored = storage.getItem(STORAGE_KEY);
  return stored === null ? createEmptyCharacter() : validateCharacter(JSON.parse(stored));
}

export function writeCharacter(storage: Pick<Storage, 'setItem'>, character: Character) {
  storage.setItem(STORAGE_KEY, JSON.stringify(character));
}
