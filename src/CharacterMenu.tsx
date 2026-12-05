import { useRef, useState } from 'react';
import { characterSlots, CHARACTER_LIMIT, readCharacter } from './storage';
import type { Character } from './model';

type Entry = { slot: number; label: string };

export function CharacterMenu({ slot, character, onSelect, onCreate }: {
  slot: number;
  character: Character;
  onSelect: (slot: number) => void;
  onCreate: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [open, setOpen] = useState(false);

  const show = () => {
    try {
      const slots = characterSlots(localStorage);
      setEntries(slots.map((number) => {
        let name = '';
        try { name = (number === slot ? character : readCharacter(localStorage, number)).name.trim(); } catch { /* Keep the slot available even if its data is invalid. */ }
        return { slot: number, label: name || `Personaje ${number}` };
      }));
    } catch {
      setEntries([{ slot, label: character.name.trim() || `Personaje ${slot}` }]);
    }
    dialog.current?.showModal();
    setOpen(true);
  };

  return (
    <>
      <button type="button" className="edit-button character-menu-toggle" onClick={show}
        aria-label="Abrir lista de personajes" aria-haspopup="dialog" aria-expanded={open} aria-controls="character-menu">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
          strokeLinecap="round" aria-hidden="true">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>
      <dialog id="character-menu" className="character-menu" ref={dialog} aria-labelledby="character-menu-title"
        onClose={() => setOpen(false)}>
        <div className="character-menu-heading">
          <h2 id="character-menu-title">Mis personajes</h2>
          <button type="button" className="secondary-button" onClick={() => dialog.current?.close()}>Cerrar</button>
        </div>
        <p className="character-menu-limit">{entries.length} de {CHARACTER_LIMIT} personajes</p>
        <ul className="character-menu-list">
          {entries.map((entry) => (
            <li key={entry.slot}>
              <button type="button" aria-current={entry.slot === slot ? 'true' : undefined} onClick={() => {
                dialog.current?.close();
                if (entry.slot !== slot) onSelect(entry.slot);
              }}>{entry.label}{entry.slot === slot && <span>Actual</span>}</button>
            </li>
          ))}
        </ul>
        <button type="button" className="primary-button" disabled={entries.length >= CHARACTER_LIMIT} onClick={() => {
          dialog.current?.close();
          onCreate();
        }}>+ Nuevo personaje</button>
      </dialog>
    </>
  );
}
