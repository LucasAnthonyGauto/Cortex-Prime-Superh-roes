import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CompetencyList, EditableIdentity, EditButton, ImportExport, Panel, Portrait, PowerList, ResourceBar, ValuesPanel, DieSelect } from './components';
import { calculateDangerLevel, calculateResourceMaxima, calculateStatGroupAverage, Character, createEmptyCharacter, hasCharacterContent, reconcileResources, STAT_GROUPS, STAT_LABELS, StatKey, validateCharacter } from './model';

import { createCharacterSlot, readActiveSlot, readCharacter, setActiveSlot } from './storage';
import { hasPendingBrowserDraft, saveBrowserDraft, syncPendingBrowserDraft } from './browserSync';
import { NotesPanel } from './NotesPanel';
import { Campaign } from './Campaign';
import { CharacterMenu } from './CharacterMenu';

const statAverageFormat = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });
const dangerLevelFormat = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function loadCharacter(slot: number): { character: Character; warning: string | null } {
  try {
    return { character: readCharacter(localStorage, slot), warning: null };
  } catch {
    return { character: createEmptyCharacter(), warning: 'No se pudo restaurar la ficha guardada. Se abrió una ficha nueva sin sobrescribir el dato anterior.' };
  }
}

export function App() {
  const adminPage = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('admin') === '1';
  if (adminPage) return <Campaign onExit={() => window.location.assign(window.location.pathname)} renderSheet={(sheet) =>
    <CharacterSheet key={sheet.id} online={sheet} />
  } />;
  return <PlayerSheet />;
}

function PlayerSheet() {
  const [selection, setSelection] = useState(() => {
    try { return { slot: readActiveSlot(localStorage), editing: false }; } catch { return { slot: 1, editing: false }; }
  });
  return <CharacterSheet key={selection.slot} slot={selection.slot} initialEditing={selection.editing} onSelectSlot={(next, editing) => {
    setActiveSlot(localStorage, next);
    setSelection({ slot: next, editing });
  }} />;
}

export type OnlineEditor = {
  id: string;
  character: Character;
  readOnly: boolean;
  save: (character: Character) => Promise<void>;
  onBack: () => void;
};

function CharacterSheet({ online, slot = 1, initialEditing = false, onSelectSlot }: {
  online?: OnlineEditor;
  slot?: number;
  initialEditing?: boolean;
  onSelectSlot?: (slot: number, editing: boolean) => void;
}) {
  const [initial] = useState(() => online ? { character: online.character, warning: null } : loadCharacter(slot));
  const [character, setCharacter] = useState(initial.character);
  const [savedCharacter, setSavedCharacter] = useState(initial.character);
  const savingOnline = useRef(false);
  const [editing, setEditing] = useState(initialEditing);
  const toolsButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  const [notice, setNotice] = useState<string | null>(initial.warning);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>(initial.warning ? 'error' : 'saved');
  const [browserSyncStatus, setBrowserSyncStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const maxima = useMemo(() => calculateResourceMaxima(character), [character]);
  const dangerLevel = calculateDangerLevel(character);
  const onlineDirty = Boolean(online && !online.readOnly && character !== savedCharacter);

  useEffect(() => {
    if (editing === wasEditing.current) return;
    wasEditing.current = editing;
    const button = editing ? closeButton.current : toolsButton.current;
    button?.focus({ preventScroll: true });
  }, [editing]);

  const sendPendingDraft = useCallback(() => {
    try {
      if (!hasPendingBrowserDraft(localStorage)) return;
    } catch {
      return;
    }
    setBrowserSyncStatus('sending');
    void syncPendingBrowserDraft().then(() => setBrowserSyncStatus('sent')).catch(() => setBrowserSyncStatus('error'));
  }, []);

  const saveCharacter = useCallback((sheet: Character, send = true) => {
    try {
      saveBrowserDraft(localStorage, sheet, slot);
      setSaveStatus('saved');
      if (send) sendPendingDraft();
      return true;
    } catch {
      setSaveStatus('error');
      setNotice('No se pudo guardar localmente. Tus cambios siguen visibles y podés exportarlos como JSON.');
      return false;
    }
  }, [sendPendingDraft, slot]);

  useEffect(() => {
    if (online || initial.warning) return;
    try {
      if (hasPendingBrowserDraft(localStorage)) sendPendingDraft();
    } catch {
      return; // Local storage is unavailable; the sheet already reports restoration errors.
    }
    window.addEventListener('online', sendPendingDraft);
    return () => window.removeEventListener('online', sendPendingDraft);
  }, [initial.warning, online, sendPendingDraft]);

  const saveOnline = async (close: boolean) => {
    if (!online || online.readOnly || savingOnline.current) return;
    if (!onlineDirty) {
      if (close) setEditing(false);
      return;
    }
    savingOnline.current = true;
    setSaveStatus('saving');
    try {
      await online.save(character);
      setSavedCharacter(character);
      setSaveStatus('saved');
      setNotice(null);
      if (close) setEditing(false);
    } catch (error) {
      setSaveStatus('error');
      setNotice(error instanceof Error ? error.message : 'No se pudo guardar en línea. Volvé a intentar o exportá tus cambios.');
    } finally {
      savingOnline.current = false;
    }
  };

  const closeToolbar = () => {
    if (online) { void saveOnline(true); return; }
    if (character === initial.character || saveCharacter(character)) setEditing(false);
  };

  useEffect(() => {
    if (online || character === initial.character) return;
    setSaveStatus('saving');
    let pending = true;
    const saveOnHide = () => {
      if (pending && saveCharacter(character, false)) pending = false;
    };
    const timeout = window.setTimeout(() => {
      if (pending && saveCharacter(character)) pending = false;
    }, 350);
    window.addEventListener('pagehide', saveOnHide);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener('pagehide', saveOnHide);
    };
  }, [character, initial.character, online, saveCharacter]);

  useEffect(() => {
    if (!onlineDirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [onlineDirty]);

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

  const switchCharacter = (target: number | 'new') => {
    if (!onSelectSlot || (character !== initial.character && !saveCharacter(character))) return false;
    try {
      const next = target === 'new' ? createCharacterSlot(localStorage) : target;
      if (next === null) {
        setNotice('Ya tenés 10 personajes en este navegador.');
        return false;
      }
      onSelectSlot(next, target === 'new');
      return true;
    } catch {
      setNotice('No se pudo abrir el personaje. Revisá el espacio de almacenamiento del navegador.');
      return false;
    }
  };

  return (
    <div className={`app-shell ${editing ? 'is-editing' : ''}`}>
      {online && <nav className="cloud-sheet-nav" aria-label="Ficha en línea">
        <button type="button" className="secondary-button" disabled={saveStatus === 'saving'} onClick={() => {
          if (!onlineDirty || window.confirm('¿Volver a la lista sin guardar los cambios en línea?')) online.onBack();
        }}>Volver a las fichas</button>
        <span role="status">{online.readOnly ? 'Vista de administración · Solo lectura' : onlineDirty ? 'Cambios sin guardar' : 'Ficha en línea'}</span>
        {!editing && onlineDirty && <button type="button" disabled={saveStatus === 'saving'} className="primary-button" onClick={() => void saveOnline(false)}>
          {saveStatus === 'saving' ? 'Guardando…' : 'Guardar en línea'}
        </button>}
      </nav>}
      {editing && (
        <header className="sheet-tools-open">
          <div className="edit-toolbar" role="group" aria-label="Acciones de la ficha">
            <ImportExport character={character} onImport={importFile} />
            <button ref={closeButton} type="button" className="primary-button" disabled={Boolean(online && saveStatus === 'saving')} onClick={closeToolbar}>
              {online && saveStatus === 'saving' ? 'Guardando…' : 'Cerrar'}
            </button>
          </div>
        </header>
      )}
      <main>
        <span className="sr-only" role="status">
          {saveStatus === 'saved' ? (online ? 'Guardado en línea' : 'Guardado local') : saveStatus === 'saving' ? 'Guardando…' : 'Error de guardado'}
        </span>
        {notice && <div className="notice" role="status"><span>{notice}</span><button type="button" onClick={() => setNotice(null)} aria-label="Cerrar aviso">×</button></div>}
        {!online && browserSyncStatus === 'error' && (
          <div className="notice" role="status">
            <span>La ficha quedó guardada en este navegador. Todavía no se pudo sincronizar con la campaña.</span>
            <button type="button" className="secondary-button sync-retry" onClick={sendPendingDraft}>Reintentar</button>
          </div>
        )}

        <section className={onSelectSlot ? 'hero-panel roster-enabled' : 'hero-panel'}>
          {onSelectSlot && <CharacterMenu slot={slot} character={character} onSelect={switchCharacter}
            onCreate={() => { switchCharacter('new'); }} />}
          {!editing && !online?.readOnly && <EditButton label="ficha" buttonRef={toolsButton} onOpen={() => setEditing(true)} />}
          <div className="hero-identity">
            <div className="hero-profile">
              <Portrait image={character.portrait} editing={editing}
                onChange={(portrait) => setCharacter((current) => ({ ...current, portrait }))} />
              <EditableIdentity character={character} editing={editing} onChange={({ name, playerName }) => setCharacter((current) => ({ ...current, name, playerName }))} />
              <output className="danger-level" aria-label="Nivel de peligrosidad" title="Nivel de peligrosidad">
                <span className="danger-level-integer" aria-hidden="true">{Math.floor(dangerLevel)}</span>
                <small className="danger-level-decimal">{dangerLevelFormat.format(dangerLevel)}</small>
              </output>
            </div>
            {!online && <p className="browser-sync-note" role="status">
              {browserSyncStatus === 'sent' ? 'Ficha guardada en la campaña.' : browserSyncStatus === 'sending' ? 'Sincronizando ficha…' : 'La ficha se comparte con el administrador de la campaña al editarla.'}
            </p>}
          </div>
          <div className="resources">
            <ResourceBar label="Vida" resourceKey="vida" current={character.currentResources.vida} maximum={maxima.vida} interactive={!online?.readOnly}
              onMaximumChange={editing
                ? (vidaMax) => updateResourceInputs((current) => ({ ...current, vidaMax }))
                : undefined}
              onChange={(vida) => setCharacter((current) => ({ ...current, currentResources: { ...current.currentResources, vida } }))} />
            <ResourceBar label="Físico" resourceKey="esfuerzoFisico" current={character.currentResources.esfuerzoFisico} maximum={maxima.esfuerzoFisico} interactive={!online?.readOnly} onChange={(esfuerzoFisico) => setCharacter((current) => ({ ...current, currentResources: { ...current.currentResources, esfuerzoFisico } }))} />
            <ResourceBar label="Mental" resourceKey="esfuerzoMental" current={character.currentResources.esfuerzoMental} maximum={maxima.esfuerzoMental} interactive={!online?.readOnly} onChange={(esfuerzoMental) => setCharacter((current) => ({ ...current, currentResources: { ...current.currentResources, esfuerzoMental } }))} />
          </div>
        </section>

        <div className="character-grid">
          <aside className="stats-column">
            <Panel title="Estadísticas" className="stats-panel">
              {(Object.keys(STAT_GROUPS) as (keyof typeof STAT_GROUPS)[]).map((group) => {
                const average = calculateStatGroupAverage(character.stats, group);
                return <section className={`stat-group group-${group}`} key={group}>
                  <h3>
                    {group}
                    <strong className="stat-group-average" title="Promedio">
                      <span className="sr-only">Promedio: </span>
                      {average === null ? '—' : statAverageFormat.format(average)}
                    </strong>
                  </h3>
                  <div className="stat-list">
                    {STAT_GROUPS[group].map((key) => (
                      <div className="stat-row" key={key}>
                        <span>{STAT_LABELS[key]}</span>
                        <DieSelect editing={editing} value={character.stats[key]} onChange={(die) => updateStat(key, die)} label={STAT_LABELS[key]} />
                      </div>
                    ))}
                  </div>
                </section>;
              })}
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
