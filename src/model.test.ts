import { describe, expect, it } from 'vitest';
import { calculateDangerLevel, calculateResourceMaxima, createEmptyCharacter, hasCharacterContent, reconcileResources, validateCharacter } from './model';

describe('nivel de peligrosidad', () => {
  it('pondera por igual las seis mejores estadísticas, los seis mejores rasgos juntos y el valor más alto', () => {
    const character = createEmptyCharacter();
    Object.assign(character.stats, { fuerza: 4, resistencia: 12, agilidad: 10, reflejos: 8, precision: 8, ingenio: 8, liderazgo: 8 });
    character.powers = [
      { id: 'p1', name: '', description: '', die: 4 },
      { id: 'p2', name: '', description: '', die: 12 },
      { id: 'p3', name: '', description: '', die: 6 },
      { id: 'p4', name: '', description: '', die: 10 },
    ];
    character.competencies = [
      { id: 'c1', name: '', description: '', die: 8 },
      { id: 'c2', name: '', description: '', die: 12 },
      { id: 'c3', name: '', description: '', die: 10 },
    ];
    character.values.justicia.die = 10;
    character.values.deber.die = 8;
    expect(calculateDangerLevel(character)).toBeCloseTo((9 + 58 / 6 + 10) / 3);
    character.values.deber.die = 12;
    expect(calculateDangerLevel(character)).toBeCloseTo((9 + 58 / 6 + 12) / 3);
  });

  it.each(['powers', 'competencies'] as const)('rellena con d4 cuando solo hay dados en %s', (key) => {
    const character = createEmptyCharacter();
    character.stats.fuerza = 8;
    character.values.justicia.die = 10;
    character[key] = [
      { id: '1', name: '', description: '', die: 12 },
      { id: '2', name: '', description: '', die: 8 },
      { id: '3', name: '', description: '', die: null },
    ];
    expect(calculateDangerLevel(character)).toBe(8);
  });

  it('calcula el nivel de una ficha sin ningún dado cargado', () => {
    expect(calculateDangerLevel(createEmptyCharacter())).toBe(4 / 3);
  });
});

describe('fórmulas de recursos', () => {
  it('inicia con Vida 4/4 y conserva el máximo al cambiar dados', () => {
    const character = createEmptyCharacter();
    character.stats.resistencia = 8;
    character.stats.fuerza = 6;
    expect(calculateResourceMaxima(character).vida).toBe(4);
    expect(character.currentResources.vida).toBe(4);
    character.vidaMax = 9;
    character.stats.fuerza = 12;
    expect(calculateResourceMaxima(character).vida).toBe(9);
  });

  it('calcula los promedios y nunca supera 12', () => {
    const character = createEmptyCharacter();
    Object.keys(character.stats).forEach((key) => { character.stats[key as keyof typeof character.stats] = 12; });
    expect(calculateResourceMaxima(character)).toEqual({ vida: 4, esfuerzoFisico: 12, esfuerzoMental: 12 });
    Object.keys(character.stats).forEach((key) => { character.stats[key as keyof typeof character.stats] = 4; });
    expect(calculateResourceMaxima(character)).toEqual({ vida: 4, esfuerzoFisico: 4, esfuerzoMental: 4 });
  });

  it('deja pendiente una fórmula incompleta', () => {
    expect(calculateResourceMaxima(createEmptyCharacter()).esfuerzoFisico).toBeNull();
  });

  it('inicializa, conserva y limita el recurso actual', () => {
    expect(reconcileResources(
      { vida: null, esfuerzoFisico: null, esfuerzoMental: null },
      { vida: null, esfuerzoFisico: null, esfuerzoMental: null },
      { vida: 8, esfuerzoFisico: null, esfuerzoMental: null },
    ).vida).toBe(8);
    expect(reconcileResources(
      { vida: 3, esfuerzoFisico: null, esfuerzoMental: null },
      { vida: 8, esfuerzoFisico: null, esfuerzoMental: null },
      { vida: 10, esfuerzoFisico: null, esfuerzoMental: null },
    ).vida).toBe(3);
    expect(reconcileResources(
      { vida: 8, esfuerzoFisico: null, esfuerzoMental: null },
      { vida: 10, esfuerzoFisico: null, esfuerzoMental: null },
      { vida: 6, esfuerzoFisico: null, esfuerzoMental: null },
    ).vida).toBe(6);
  });
});

describe('validación de importación', () => {
  it('acepta una ficha nueva válida', () => expect(validateCharacter(createEmptyCharacter())).toEqual(createEmptyCharacter()));
  it('conserva competencias antiguas sin descripción y las deja listas para editar', () => {
    const oldTrait = { id: 'competencia-1', name: 'Medicina', die: 6 };
    const character = validateCharacter({ ...createEmptyCharacter(), competencies: [oldTrait] });
    expect(character.competencies).toEqual([{ ...oldTrait, description: '' }]);
  });
  it('rechaza descripciones de competencias que no sean texto', () => {
    const invalidTrait = { id: 'competencia-1', name: 'Medicina', die: 6, description: 42 };
    expect(() => validateCharacter({ ...createEmptyCharacter(), competencies: [invalidTrait] })).toThrow(/competencias/);
  });
  it('considera que una ficha con una nota escrita tiene contenido', () => {
    const character = createEmptyCharacter();
    character.notes = [{ id: 'note-1', title: 'Motivaciones', text: '' }];
    expect(hasCharacterContent(validateCharacter(character))).toBe(true);
  });
  it('rechaza notas con IDs duplicados o texto inválido', () => {
    const character = createEmptyCharacter();
    const note = { id: 'note-1', title: 'Motivaciones', text: 'Proteger a mi equipo.' };
    expect(() => validateCharacter({ ...character, notes: [note, note] })).toThrow(/notas/i);
    expect(() => validateCharacter({ ...character, notes: [{ ...note, text: 4 }] })).toThrow(/notas/i);
  });
  it('migra una ficha versión 1 preservando la Vida máxima y actual', () => {
    const { vidaMax: _vidaMax, ...candidate } = createEmptyCharacter();
    candidate.stats.fuerza = 6;
    candidate.stats.resistencia = 8;
    candidate.currentResources.vida = 3;
    const migrated = validateCharacter({ ...candidate, schemaVersion: 1 });
    expect(migrated.vidaMax).toBe(7);
    expect(migrated.currentResources.vida).toBe(3);
  });
  it('rechaza un máximo manual fuera de rango', () => {
    expect(() => validateCharacter({ ...createEmptyCharacter(), vidaMax: 13 })).toThrow(/Vida máxima/);
  });
  it('rechaza un retrato importado con URL externa', () => {
    expect(() => validateCharacter({ ...createEmptyCharacter(), portrait: 'https://example.com/imagen.jpg' })).toThrow(/retrato/);
  });
  it('inicializa en 4/4 las fichas anteriores con Vida sin configurar', () => {
    const candidate = createEmptyCharacter();
    candidate.currentResources.vida = null;
    const migrated = validateCharacter({ ...candidate, vidaMax: null });
    expect(migrated.vidaMax).toBe(4);
    expect(migrated.currentResources.vida).toBe(4);
  });
  it('rechaza dados intermedios sin alterar el original', () => {
    const candidate = createEmptyCharacter() as unknown as { stats: { fuerza: number } };
    candidate.stats.fuerza = 7;
    expect(() => validateCharacter(candidate)).toThrow(/estadísticas/);
  });
  it('rechaza recursos por encima del máximo', () => {
    const candidate = createEmptyCharacter();
    Object.keys(candidate.stats).forEach((key) => { candidate.stats[key as keyof typeof candidate.stats] = 4; });
    candidate.vidaMax = 4;
    candidate.currentResources = { vida: 5, esfuerzoFisico: 4, esfuerzoMental: 4 };
    expect(() => validateCharacter(candidate)).toThrow(/recursos/);
  });
});
