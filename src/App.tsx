import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CompetencyList, EditableIdentity, EditButton, ImportExport, Panel, Portrait, PowerList, ResourceBar, ValuesPanel, DieSelect } from './components';
import { calculateResourceMaxima, Character, createEmptyCharacter, hasCharacterContent, reconcileResources, STAT_GROUPS, STAT_LABELS, StatKey, validateCharacter } from './model';

import { readCharacter, writeCharacter } from './storage';
import { NotesPanel } from './NotesPanel';

function loadCharacter(): { character: Character; warning: string | null } {
  try {
    return { character: readCharacter(localStorage), warning: null };
  } catch {
    return { character: createEmptyCharacter(), warning: 'No se pudo restaurar la ficha guardada. Se abrió una ficha nueva sin sobrescribir el dato anterior.' };
  }
}

export function App() {
  const [initial] = useState(loadCharacter);
  const [character, setCharacter] = useState(initial.character);
  const [editing, setEditing] = useState(false);
  const toolsButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  const [notice, setNotice] = useState<string | null>(initial.warning);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>(initial.warning ? 'error' : 'saved');
  const maxima = useMemo(() => calculateResourceMaxima(character), [character]);

  useEffect(() => {
    if (editing === wasEditing.current) return;
    wasEditing.current = editing;
    const button = editing ? closeButton.current : toolsButton.current;
    button?.focus({ preventScroll: true });
  }, [editing]);

  const saveCharacter = useCallback((sheet: Character) => {
    try {
      writeCharacter(localStorage, sheet);
      setSaveStatus('saved');
      return true;
    } catch {
      setSaveStatus('error');
      setNotice('No se pudo guardar localmente. Tus cambios siguen visibles y podés exportarlos como JSON.');
      return false;
    }
  }, []);

  const closeToolbar = () => {
    if (character === initial.character || saveCharacter(character)) setEditing(false);
  };

  useEffect(() => {
    if (character === initial.character) return;
    setSaveStatus('saving');
    let pending = true;
    const save = () => {
      if (pending && saveCharacter(character)) pending = false;
    };
    const timeout = window.setTimeout(save, 350);
    window.addEventListener('pagehide', save);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener('pagehide', save);
    };
  }, [character, initial.character, saveCharacter]);

  const updateResourceInputs = (update: (current: Character) => Character) => setCharacter((current) => {
    const next = update(current);
    return {
      ...next,
      currentResources: reconcileResources(current.currentResources, calculateResourceMaxima(current), calculateResourceMaxima(next)),
    };
  });
  const updateStat = (key: StatKey, die: Character['stats'][StatKey]) =>
    updateResourceInputs((current) => ({ ...current, stats: { ...current.stats, [key]: die } }));

  const importFile = async (file: File) => {
    try {
      const imported = validateCharacter(JSON.parse(await file.text()));
      if (hasCharacterContent(character) && !window.confirm('La importación reemplazará la ficha actual. ¿Continuar?')) return;
      setCharacter(imported);
      setNotice('Ficha importada correctamente.');
    } catch (error) {
      setNotice(error instanceof Error ? `No se importó el archivo: ${error.message}` : 'No se importó el archivo: JSON inválido.');
    }
  };

  return (
    <div className={`app-shell ${editing ? 'is-editing' : ''}`}>
      {editing && (
        <header className="sheet-tools-open">
          <div className="edit-toolbar" role="group" aria-label="Acciones de la ficha">
            <ImportExport character={character} onImport={importFile} />
            <button ref={closeButton} type="button" className="primary-button" onClick={closeToolbar}>Cerrar</button>
          </div>
        </header>
      )}
      <main>
        <span className="sr-only" role="status">
          {saveStatus === 'saved' ? 'Guardado local' : saveStatus === 'saving' ? 'Guardando…' : 'Error de guardado'}
        </span>
        {notice && <div className="notice" role="status"><span>{notice}</span><button type="button" onClick={() => setNotice(null)} aria-label="Cerrar aviso">×</button></div>}

        <section className="hero-panel">
          {!editing && <EditButton label="ficha" buttonRef={toolsButton} onOpen={() => setEditing(true)} />}
          <div className="hero-identity">
            <Portrait image={character.portrait} editing={editing}
              onChange={(portrait) => setCharacter((current) => ({ ...current, portrait }))} />
            <EditableIdentity character={character} editing={editing} onChange={({ name, playerName }) => setCharacter((current) => ({ ...current, name, playerName }))} />
          </div>
          <div className="resources">
            <ResourceBar label="Vida" resourceKey="vida" current={character.currentResources.vida} maximum={maxima.vida}
              onMaximumChange={editing
                ? (vidaMax) => updateResourceInputs((current) => ({ ...current, vidaMax }))
                : undefined}
              onChange={(vida) => setCharacter((current) => ({ ...current, currentResources: { ...current.currentResources, vida } }))} />
            <ResourceBar label="Físico" resourceKey="esfuerzoFisico" current={character.currentResources.esfuerzoFisico} maximum={maxima.esfuerzoFisico} onChange={(esfuerzoFisico) => setCharacter((current) => ({ ...current, currentResources: { ...current.currentResources, esfuerzoFisico } }))} />
            <ResourceBar label="Mental" resourceKey="esfuerzoMental" current={character.currentResources.esfuerzoMental} maximum={maxima.esfuerzoMental} onChange={(esfuerzoMental) => setCharacter((current) => ({ ...current, currentResources: { ...current.currentResources, esfuerzoMental } }))} />
          </div>
        </section>

        <div className="character-grid">
          <aside className="stats-column">
            <Panel title="Estadísticas" className="stats-panel">
              {(Object.keys(STAT_GROUPS) as (keyof typeof STAT_GROUPS)[]).map((group) => (
                <section className={`stat-group group-${group}`} key={group}>
                  <h3>{group}</h3>
                  <div className="stat-list">
                    {STAT_GROUPS[group].map((key) => (
                      <div className="stat-row" key={key}>
                        <span>{STAT_LABELS[key]}</span>
                        <DieSelect editing={editing} value={character.stats[key]} onChange={(die) => updateStat(key, die)} label={STAT_LABELS[key]} />
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </Panel>
          </aside>
          <div className="traits-column">
            <div className="traits-grid">
              <PowerList editing={editing} powers={character.powers} onChange={(powers) => setCharacter((current) => ({ ...current, powers }))} />
              <CompetencyList editing={editing} competencies={character.competencies} onChange={(competencies) => setCharacter((current) => ({ ...current, competencies }))} />
            </div>
            <ValuesPanel editing={editing} values={character.values} onChange={(key, value) => setCharacter((current) => ({ ...current, values: { ...current.values, [key]: value } }))} />
          </div>
        </div>
        <NotesPanel editing={editing} notes={character.notes ?? []}
          onChange={(notes) => setCharacter((current) => ({ ...current, notes }))} />
      </main>
    </div>
  );
}
