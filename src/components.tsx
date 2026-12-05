import { useId, useRef, useState } from 'react';
import { AssignedDie, Character, CharacterValue, DICE, Die, RESOURCE_LIMIT, ResourceKey, Trait, VALUE_INFO, VALUE_KEYS } from './model';

type DieSelectProps = {
  value: AssignedDie;
  onChange: (die: AssignedDie) => void;
  label: string;
  editing?: boolean;
};

export function DieSelect({ value, onChange, label, editing = true }: DieSelectProps) {
  if (!editing) {
    return <span className="die-display" aria-label={value === null ? 'Sin dado' : `d${value}`}>{value === null ? '—' : `d${value}`}</span>;
  }
  return (
    <select
      className="die-select"
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value === '' ? null : Number(event.target.value) as Die)}
      aria-label={`Dado de ${label}`}
    >
      <option value="">Sin dado</option>
      {DICE.map((die) => <option key={die} value={die}>d{die}</option>)}
    </select>
  );
}

export function EditButton({ label, onOpen, buttonRef }: {
  label: string;
  onOpen: () => void;
  buttonRef?: React.Ref<HTMLButtonElement>;
}) {
  return (
    <button ref={buttonRef} type="button" className="edit-button" aria-label={`Editar ${label}`} title={`Editar ${label}`} onClick={onOpen}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m15 5 4 4M4 20l4.5-1 11-11a2.8 2.8 0 0 0-4-4l-11 11L4 20Z" />
      </svg>
    </button>
  );
}

export function Panel({ title, children, className = '' }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`panel ${className}`}>
      <h2 className="panel-heading">{title}</h2>
      {children}
    </section>
  );
}

type ResourceBarProps = {
  label: string;
  resourceKey: ResourceKey;
  current: number | null;
  maximum: number | null;
  onMaximumChange?: (value: number) => void;
  onChange: (value: number) => void;
  interactive?: boolean;
};

export function ResourceBar({ label, resourceKey, current, maximum, onMaximumChange, onChange, interactive = true }: ResourceBarProps) {
  const pending = maximum === null || current === null;
  const [maximumError, setMaximumError] = useState(false);
  const maximumErrorId = useId();
  return (
    <div className={`resource resource-${resourceKey}`}>
      <div className="resource-header">
        <span>{label}</span>
        {onMaximumChange ? (
          <div className="resource-counter">
            <output aria-live="polite" aria-label="Vida actual">{current}</output>
            <span aria-hidden="true">/</span>
            <input
              key={maximum}
              aria-label="Vida máxima"
              type="number"
              inputMode="numeric"
              min={1}
              max={RESOURCE_LIMIT}
              step={1}
              defaultValue={maximum ?? ''}
              placeholder="1–12"
              aria-describedby={maximumError ? maximumErrorId : undefined}
              onChange={() => setMaximumError(false)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur();
              }}
              onBlur={(event) => {
                const input = event.currentTarget;
                const value = input.valueAsNumber;
                if (input.value === '' && maximum === null && !input.validity.badInput) return;
                if (!input.validity.valid || !Number.isInteger(value)) {
                  input.value = maximum === null ? '' : String(maximum);
                  setMaximumError(true);
                  return;
                }
                if (value !== maximum) onMaximumChange(value);
              }}
            />
          </div>
        ) : <output aria-live="polite">{pending ? 'Pendiente' : `${current} / ${maximum}`}</output>}
      </div>
      <div className="resource-detail">
        {onMaximumChange && maximumError && <span id={maximumErrorId} className="resource-error" role="status">Ingresá un número entero entre 1 y {RESOURCE_LIMIT}.</span>}
        {!pending && (
          <div className={interactive ? 'resource-controls' : undefined}>
            {interactive && <button type="button" className="step-button" onClick={() => onChange(current - 1)} disabled={current === 0} aria-label={`Restar uno a ${label}`}>−</button>}
            <div className="segments" role="group" aria-label={`${label}: ${current} de ${maximum}`}>
              {Array.from({ length: maximum }, (_, index) => {
                const position = index + 1;
                const filled = position <= current;
                const className = `segment ${filled ? 'filled' : 'spent'}`;
                if (!interactive) return <span key={position} className={className} aria-hidden="true" />;
                return (
                  <button
                    type="button"
                    key={position}
                    className={className}
                    onClick={() => onChange(position)}
                    aria-label={`${label}, fijar actual en ${position}`}
                    aria-pressed={filled}
                  />
                );
              })}
            </div>
            {interactive && <button type="button" className="step-button" onClick={() => onChange(current + 1)} disabled={current === maximum} aria-label={`Sumar uno a ${label}`}>+</button>}
          </div>
        )}
        {pending && !onMaximumChange && <span className="resource-help">Completá los dados en Estadísticas.</span>}
      </div>
    </div>
  );
}

type TraitListProps = { editing: boolean; onChange: (traits: Trait[]) => void };

const traitLabels = {
  power: { title: 'Poderes', name: 'Nombre del poder', item: 'poder', empty: 'Todavía no hay poderes descubiertos.', article: 'el' },
  competency: { title: 'Competencias', name: 'Nombre de la competencia', item: 'competencia', empty: 'No hay competencias cargadas.', article: 'la' },
} as const;

function TraitList({ traits, onChange, editing, kind }: TraitListProps & { traits: Trait[]; kind: keyof typeof traitLabels }) {
  const labels = traitLabels[kind];
  const hasContent = (trait: Trait) => Boolean(trait.name.trim() || trait.description.trim() || trait.die !== null);
  const visibleTraits = editing ? traits : traits.filter(hasContent);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const update = (id: string, patch: Partial<Omit<Trait, 'id'>>) => onChange(traits.map((trait) => trait.id === id ? { ...trait, ...patch } : trait));
  const remove = (trait: Trait) => {
    if (hasContent(trait) && !window.confirm(`¿Eliminar ${labels.article} ${labels.item} “${trait.name || 'sin nombre'}”?`)) return;
    onChange(traits.filter((item) => item.id !== trait.id));
  };
  const add = () => {
    const id = crypto.randomUUID();
    onChange([...traits, { id, name: '', die: null, description: '' }]);
    setExpanded((current) => new Set(current).add(id));
  };
  return (
    <Panel title={labels.title}>
      <div className="stack">
        {visibleTraits.length === 0 && <EmptyState text={labels.empty} />}
        {visibleTraits.map((trait, index) => {
          const open = expanded.has(trait.id);
          const itemName = trait.name.trim() || `${labels.item} ${index + 1}`;
          return (
            <article className="trait-card" key={trait.id}>
              <div className="trait-main">
                {editing ? <label>
                  <span className="sr-only">{labels.name} {index + 1}</span>
                  <input value={trait.name} onChange={(event) => update(trait.id, { name: event.target.value })} placeholder={labels.name} />
                </label> : <h3 className="trait-name">{trait.name.trim() || `${labels.item[0].toUpperCase()}${labels.item.slice(1)} sin nombre`}</h3>}
                <DieSelect editing={editing} value={trait.die} onChange={(die) => update(trait.id, { die })} label={itemName} />
              </div>
              {editing && <div className="trait-actions">
                <button type="button" className="text-button" onClick={() => setExpanded((current) => {
                  const next = new Set(current);
                  if (open) next.delete(trait.id);
                  else next.add(trait.id);
                  return next;
                })} aria-expanded={open}>{open ? 'Ocultar descripción' : 'Editar descripción'}</button>
                <button type="button" className="icon-button danger" onClick={() => remove(trait)} aria-label={`Eliminar ${itemName}`}>Eliminar</button>
              </div>}
              {editing && open && <textarea value={trait.description} onChange={(event) => update(trait.id, { description: event.target.value })} placeholder="Descripción y funcionamiento" aria-label={`Descripción de ${itemName}`} rows={4} />}
              {!editing && trait.description.trim() && (
                <details className="trait-description">
                  <summary>Descripción</summary>
                  <p className="read-text">{trait.description}</p>
                </details>
              )}
            </article>
          );
        })}
      </div>
      {editing && <button type="button" className="add-button" onClick={add}>+ Agregar {labels.item}</button>}
    </Panel>
  );
}

export function PowerList({ powers, ...props }: TraitListProps & { powers: Trait[] }) {
  return <TraitList traits={powers} kind="power" {...props} />;
}

export function CompetencyList({ competencies, ...props }: TraitListProps & { competencies: Trait[] }) {
  return <TraitList traits={competencies} kind="competency" {...props} />;
}

export function ValuesPanel({ values, onChange, editing }: { editing: boolean; values: Character['values']; onChange: (key: keyof Character['values'], value: CharacterValue) => void }) {
  return (
    <Panel title="Valores y motivaciones" className="values-panel">
      <div className="values-grid">
        {VALUE_KEYS.map((key) => {
          const [label, meaning] = VALUE_INFO[key];
          const value = values[key];
          return (
            <article className="value-card" key={key}>
              <div className="value-heading">
                <div><h3>{label}</h3>{editing && <p>{meaning}</p>}</div>
                <DieSelect editing={editing} value={value.die} onChange={(die) => onChange(key, { ...value, die })} label={label} />
              </div>
              {editing ? <label>
                <span>Declaración personal</span>
                <textarea rows={3} value={value.statement} onChange={(event) => onChange(key, { ...value, statement: event.target.value })} placeholder={`¿Qué significa ${label.toLowerCase()} para este personaje?`} />
              </label> : value.statement.trim() && <p className="read-text">{value.statement}</p>}
            </article>
          );
        })}
      </div>
    </Panel>
  );
}

function EmptyState({ text }: { text: string }) {
  return <p className="empty-state">{text}</p>;
}

export function Portrait({ image, editing, onChange }: {
  image?: string | null;
  editing: boolean;
  onChange: (portrait: string | null) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState('');
  const [reading, setReading] = useState(false);

  async function loadPortrait(file: File) {
    if (file.size > 8 * 1024 * 1024) {
      setStatus('Elegí una imagen de hasta 8 MB.');
      return;
    }
    setReading(true);
    setStatus('');
    try {
      const bitmap = await createImageBitmap(file);
      try {
        const canvas = document.createElement('canvas');
        const size = Math.min(bitmap.width, bitmap.height);
        canvas.width = canvas.height = Math.min(size, 256);
        const context = canvas.getContext('2d');
        if (!context || size === 0) throw new Error('Imagen inválida');
        context.fillStyle = '#151920';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(bitmap, (bitmap.width - size) / 2, (bitmap.height - size) / 2,
          size, size, 0, 0, canvas.width, canvas.height);
        onChange(canvas.toDataURL('image/jpeg', 0.85));
      } finally {
        bitmap.close();
      }
    } catch {
      setStatus('No se pudo abrir el retrato. Probá con JPG, PNG o WebP.');
    } finally {
      setReading(false);
    }
  }

  return (
    <div className="portrait-block">
      <div className="portrait-frame">
        {image ? <img src={image} alt="Retrato del personaje" width="96" height="96" /> : (
          <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
            <circle cx="12" cy="8" r="3.4" />
            <path d="M5 20v-1a7 7 0 0 1 14 0v1" />
          </svg>
        )}
      </div>
      {editing && <div className="portrait-actions">
        <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) void loadPortrait(file);
        }} />
        <button type="button" className="secondary-button" disabled={reading} onClick={() => fileInput.current?.click()}>
          {reading ? 'Cargando…' : image ? 'Cambiar foto' : 'Cargar foto'}
        </button>
        {image && <button type="button" className="text-button" disabled={reading} onClick={() => { onChange(null); setStatus(''); }}>Quitar foto</button>}
        {status && <span className="resource-error" role="status">{status}</span>}
      </div>}
    </div>
  );
}

export function ImportExport({ character, onImport }: { character: Character; onImport: (file: File) => void }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const exportCharacter = () => {
    const blob = new Blob([JSON.stringify(character, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${character.name.trim().replace(/[^a-z0-9áéíóúñ]+/gi, '-').replace(/^-|-$/g, '') || 'personaje'}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="file-actions">
      <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={(event) => {
        const file = event.target.files?.[0]; if (file) onImport(file); event.target.value = '';
      }} />
      <button type="button" className="secondary-button" onClick={() => fileInput.current?.click()}>Importar JSON</button>
      <button type="button" className="secondary-button" onClick={exportCharacter}>Exportar JSON</button>
    </div>
  );
}

export function EditableIdentity({ character, editing, onChange }: { character: Character; editing: boolean; onChange: (patch: Pick<Character, 'name' | 'playerName'>) => void }) {
  const characterId = useId();
  const playerId = useId();
  if (!editing) {
    return <div className="identity-readout">
      <h1>{character.name.trim() || 'Personaje sin nombre'}</h1>
      {character.playerName.trim() && <p>{character.playerName}</p>}
    </div>;
  }
  return (
    <div className="identity">
      <div className="identity-fields">
        <label htmlFor={characterId}>Nombre del personaje</label>
        <input id={characterId} className="character-name" value={character.name} onChange={(event) => onChange({ name: event.target.value, playerName: character.playerName })} placeholder="Nombre del personaje" />
        <label htmlFor={playerId}>Nombre del jugador <span>(opcional)</span></label>
        <input id={playerId} value={character.playerName} onChange={(event) => onChange({ name: character.name, playerName: event.target.value })} placeholder="Nombre del jugador" />
      </div>
    </div>
  );
}
