import { expect, it } from 'vitest';
import { createEmptyCharacter } from './model';
import { readCharacter, writeCharacter } from './storage';

it('restaura la ficha y conserva un recurso consumido al volver a leerla', () => {
  const storage = new Map<string, string>();
  const character = createEmptyCharacter();
  character.name = 'Centinela';
  character.stats.fuerza = 6;
  character.stats.resistencia = 8;
  character.vidaMax = 9;
  character.portrait = 'data:image/jpeg;base64,/9j/2Q==';
  character.notes = [{ id: 'note-1', title: 'Motivación', text: 'Proteger el barrio.\nCumplir mi promesa.' }];
  character.competencies = [{ id: 'medicina', name: 'Medicina', die: 6, description: 'Primeros auxilios.\nAtención en campo.' }];
  character.currentResources.vida = 3;
  character.values.deber = { die: 10, statement: 'Cumplir mi promesa.' };
  writeCharacter({ setItem: (key, value) => storage.set(key, value) }, character);
  const restored = readCharacter({ getItem: (key) => storage.get(key) ?? null });
  expect(restored).toEqual(character);
  expect(restored).not.toBe(character);
  expect(restored.powers).toEqual([]);
});

it('detecta almacenamiento dañado sin modificarlo', () => {
  const getItem = () => '{';
  expect(() => readCharacter({ getItem })).toThrow();
});
