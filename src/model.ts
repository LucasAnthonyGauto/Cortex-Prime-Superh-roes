export const DICE = [4, 6, 8, 10, 12] as const;
export type Die = (typeof DICE)[number];
export type AssignedDie = Die | null;

export const STAT_GROUPS = {
  fisicas: ['fuerza', 'resistencia', 'agilidad', 'reflejos', 'precision'],
  mentales: ['inteligencia', 'percepcion', 'voluntad', 'concentracion', 'ingenio', 'intuicion'],
  sociales: ['sociabilidad', 'persuasion', 'intimidacion', 'engano', 'empatia', 'liderazgo'],
} as const;

export const STAT_LABELS = {
  fuerza: 'Fuerza', resistencia: 'Resistencia', agilidad: 'Agilidad', reflejos: 'Reflejos', precision: 'Precisión',
  inteligencia: 'Inteligencia', percepcion: 'Percepción', voluntad: 'Voluntad', concentracion: 'Concentración', ingenio: 'Ingenio', intuicion: 'Intuición',
  sociabilidad: 'Sociabilidad', persuasion: 'Persuasión', intimidacion: 'Intimidación', engano: 'Engaño', empatia: 'Empatía', liderazgo: 'Liderazgo',
} as const;

export type StatKey = keyof typeof STAT_LABELS;
export const STAT_KEYS = Object.keys(STAT_LABELS) as StatKey[];

export const VALUE_INFO = {
  libertad: ['Libertad', 'Defender la autonomía propia o ajena.'],
  justicia: ['Justicia', 'Actuar según lo que considera correcto y reparar injusticias.'],
  vinculos: ['Vínculos', 'Proteger a las personas que le importan.'],
  ambicion: ['Ambición', 'Alcanzar objetivos, adquirir poder o superarse.'],
  supervivencia: ['Supervivencia', 'Preservar su existencia, seguridad y bienestar.'],
  deber: ['Deber', 'Cumplir responsabilidades, compromisos o convicciones.'],
} as const;

export type ValueKey = keyof typeof VALUE_INFO;
export const VALUE_KEYS = Object.keys(VALUE_INFO) as ValueKey[];
export type ResourceKey = 'vida' | 'esfuerzoFisico' | 'esfuerzoMental';
export const RESOURCE_LIMIT = 12;
const DEFAULT_LIFE = 4;

export type Trait = { id: string; name: string; die: AssignedDie; description: string };
export type CharacterValue = { die: AssignedDie; statement: string };
export type CharacterNote = { id: string; title: string; text: string };

export type Character = {
  schemaVersion: 2;
  name: string;
  playerName: string;
  portrait?: string | null;
  stats: Record<StatKey, AssignedDie>;
  powers: Trait[];
  competencies: Trait[];
  values: Record<ValueKey, CharacterValue>;
  notes?: CharacterNote[];
  vidaMax: number | null;
  currentResources: Record<ResourceKey, number | null>;
};

const emptyRecord = <K extends string, V>(keys: readonly K[], make: () => V) =>
  Object.fromEntries(keys.map((key) => [key, make()])) as Record<K, V>;

export function createEmptyCharacter(): Character {
  return {
    schemaVersion: 2,
    name: '',
    playerName: '',
    stats: emptyRecord(STAT_KEYS, () => null),
    powers: [],
    competencies: [],
    values: emptyRecord(VALUE_KEYS, () => ({ die: null, statement: '' })),
    vidaMax: DEFAULT_LIFE,
    currentResources: { vida: DEFAULT_LIFE, esfuerzoFisico: null, esfuerzoMental: null },
  };
}

const allAssigned = (values: AssignedDie[]): values is Die[] => values.every((value) => value !== null);

export function calculateStatGroupAverage(stats: Character['stats'], group: keyof typeof STAT_GROUPS): number | null {
  const dice = STAT_GROUPS[group].map((key) => stats[key]).filter((die): die is Die => die !== null);
  return dice.length ? dice.reduce((sum, die) => sum + die, 0) / dice.length : null;
}

function highestSix(dice: AssignedDie[]): Die[] {
  return dice.filter((die): die is Die => die !== null).sort((a, b) => b - a).slice(0, 6);
}

export function calculateDangerLevel({ stats, powers, competencies, values }: Pick<Character, 'stats' | 'powers' | 'competencies' | 'values'>): number {
  const bestStats = highestSix(Object.values(stats));
  const statAverage = bestStats.reduce((sum, die) => sum + die, 0) / (bestStats.length || 1);

  const bestTraits = highestSix([...powers, ...competencies].map((trait) => trait.die));
  const missingTraits = 6 - bestTraits.length;
  const traitAverage = bestTraits.reduce((sum, die) => sum + die, missingTraits * 4) / 6;

  const highestValue = Math.max(...Object.values(values).map(({ die }) => die ?? 0));
  return (statAverage + traitAverage + highestValue) / 3;
}

export function calculateResourceMaxima({ stats, vidaMax }: Pick<Character, 'stats' | 'vidaMax'>): Record<ResourceKey, number | null> {
  const fisico = STAT_GROUPS.fisicas.map((key) => stats[key]);
  const mental = STAT_GROUPS.mentales.map((key) => stats[key]);
  return {
    vida: vidaMax,
    esfuerzoFisico: allAssigned(fisico) ? Math.floor(fisico.reduce((sum, die) => sum + die, 0) / 5) : null,
    esfuerzoMental: allAssigned(mental) ? Math.floor(mental.reduce((sum, die) => sum + die, 0) / 6) : null,
  };
}

export function reconcileResources(
  previous: Character['currentResources'],
  oldMaxima: Record<ResourceKey, number | null>,
  newMaxima: Record<ResourceKey, number | null>,
): Character['currentResources'] {
  return (Object.keys(newMaxima) as ResourceKey[]).reduce((next, key) => {
    const maximum = newMaxima[key];
    if (maximum === null) next[key] = null;
    else if (oldMaxima[key] === null || previous[key] === null) next[key] = maximum;
    else next[key] = Math.min(previous[key], maximum);
    return next;
  }, { ...previous });
}

export function hasCharacterContent(character: Character): boolean {
  return Boolean(character.name.trim() || character.playerName.trim() || character.portrait || character.vidaMax !== DEFAULT_LIFE ||
    character.currentResources.vida !== DEFAULT_LIFE || character.powers.length || character.competencies.length ||
    character.notes?.some((note) => note.title.trim() || note.text.trim()) ||
    STAT_KEYS.some((key) => character.stats[key] !== null) ||
    VALUE_KEYS.some((key) => character.values[key].die !== null || character.values[key].statement.trim()));
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const exactKeys = (record: Record<string, unknown>, keys: readonly string[]) => {
  const actual = Object.keys(record).sort();
  return actual.length === keys.length && actual.every((key, index) => key === [...keys].sort()[index]);
};
const validDie = (value: unknown): value is AssignedDie => value === null || DICE.includes(value as Die);

export function validateCharacter(input: unknown): Character {
  if (!isRecord(input) || (input.schemaVersion !== 1 && input.schemaVersion !== 2)) {
    throw new Error('La versión del archivo no es compatible.');
  }
  const legacy = input.schemaVersion === 1;
  const topKeys = ['schemaVersion', 'name', 'playerName', 'stats', 'powers', 'competencies', 'values', 'currentResources'];
  if (!legacy) topKeys.push('vidaMax');
  if (!legacy && Object.hasOwn(input, 'portrait')) {
    topKeys.push('portrait');
    const portrait = input.portrait;
    if (portrait !== null && (typeof portrait !== 'string' || portrait.length > 300_000 ||
      !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(portrait))) {
      throw new Error('El retrato de la ficha no es válido.');
    }
  }
  if (!legacy && Object.hasOwn(input, 'notes')) {
    topKeys.push('notes');
    const notes = input.notes;
    const isNote = (note: unknown): note is CharacterNote =>
      isRecord(note) && exactKeys(note, ['id', 'title', 'text']) &&
      typeof note.id === 'string' && note.id.trim().length > 0 &&
      typeof note.title === 'string' && typeof note.text === 'string';
    if (!Array.isArray(notes) || !notes.every(isNote) || new Set(notes.map((note) => note.id)).size !== notes.length) {
      throw new Error('Las notas deben tener un ID único, título y texto.');
    }
  }
  if (!exactKeys(input, topKeys)) throw new Error('El archivo contiene campos faltantes o desconocidos.');
  if (typeof input.name !== 'string' || typeof input.playerName !== 'string') throw new Error('Los nombres deben ser texto.');
  if (!isRecord(input.stats)) throw new Error('Las 17 estadísticas o sus dados no son válidos.');
  const stats = input.stats;
  if (!exactKeys(stats, STAT_KEYS) || !STAT_KEYS.every((key) => validDie(stats[key]))) {
    throw new Error('Las 17 estadísticas o sus dados no son válidos.');
  }
  const validTrait = (entry: unknown, descriptionRequired: boolean): boolean => {
    if (!isRecord(entry)) return false;
    const hasDescription = Object.hasOwn(entry, 'description');
    return exactKeys(entry, hasDescription ? ['id', 'name', 'die', 'description'] : ['id', 'name', 'die']) &&
      typeof entry.id === 'string' && entry.id.length > 0 && typeof entry.name === 'string' && validDie(entry.die) &&
      (hasDescription ? typeof entry.description === 'string' : !descriptionRequired);
  };
  if (!Array.isArray(input.powers) || !input.powers.every((item) => validTrait(item, true))) throw new Error('La lista de poderes no es válida.');
  if (!Array.isArray(input.competencies) || !input.competencies.every((item) => validTrait(item, false))) throw new Error('La lista de competencias no es válida.');
  const ids = [...input.powers, ...input.competencies].map((item) => (item as Record<string, unknown>).id);
  if (new Set(ids).size !== ids.length) throw new Error('Los IDs de rasgos deben ser únicos.');
  if (!isRecord(input.values)) throw new Error('Los seis valores no son válidos.');
  const values = input.values;
  if (!exactKeys(values, VALUE_KEYS) || !VALUE_KEYS.every((key) => {
    const value = values[key];
    return isRecord(value) && exactKeys(value, ['die', 'statement']) && validDie(value.die) && typeof value.statement === 'string';
  })) throw new Error('Los seis valores no son válidos.');
  if (!isRecord(input.currentResources) || !exactKeys(input.currentResources, ['vida', 'esfuerzoFisico', 'esfuerzoMental'])) {
    throw new Error('Los recursos no son válidos.');
  }
  // Conservar el máximo de la ficha anterior al pasar a Vida manual.
  const oldLifeDice = [stats.resistencia, stats.fuerza] as AssignedDie[];
  const vidaMax = legacy
    ? (allAssigned(oldLifeDice) ? Math.floor((4 * oldLifeDice[0] + 2 * oldLifeDice[1]) / 6) : null)
    : input.vidaMax;
  if (vidaMax !== null && (typeof vidaMax !== 'number' || !Number.isInteger(vidaMax) || vidaMax < 1 || vidaMax > RESOURCE_LIMIT)) {
    throw new Error('La Vida máxima debe ser un entero entre 1 y 12.');
  }
  const competencies = (input.competencies as (Omit<Trait, 'description'> & { description?: string })[])
    .map((trait) => ({ ...trait, description: trait.description ?? '' }));
  const character = { ...input, schemaVersion: 2, vidaMax, competencies } as unknown as Character;
  const maxima = calculateResourceMaxima(character);
  for (const key of Object.keys(maxima) as ResourceKey[]) {
    const current = character.currentResources[key];
    const maximum = maxima[key];
    if ((maximum === null && current !== null) || (maximum !== null && (!Number.isInteger(current) || current! < 0 || current! > maximum))) {
      throw new Error('Los valores actuales de recursos no respetan sus límites.');
    }
  }
  if (character.vidaMax !== null) return character;
  return {
    ...character,
    vidaMax: DEFAULT_LIFE,
    currentResources: { ...character.currentResources, vida: DEFAULT_LIFE },
  };
}
