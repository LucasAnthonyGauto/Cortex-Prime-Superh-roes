import { useState } from 'react';
import { Panel } from './components';
import type { CharacterNote } from './model';

type NotesPanelProps = {
  notes: CharacterNote[];
  editing: boolean;
  onChange: (notes: CharacterNote[]) => void;
};

const hasText = (note: CharacterNote) => Boolean(note.title.trim() || note.text.trim());

export function NotesPanel({ notes, editing, onChange }: NotesPanelProps) {
  const [newNoteId, setNewNoteId] = useState<string | null>(null);
  const visibleNotes = editing ? notes : notes.filter(hasText);

  const addNote = () => {
    const id = crypto.randomUUID();
    setNewNoteId(id);
    onChange([...notes, { id, title: '', text: '' }]);
  };

  const updateNote = (id: string, patch: Partial<Pick<CharacterNote, 'title' | 'text'>>) => {
    onChange(notes.map((note) => note.id === id ? { ...note, ...patch } : note));
  };

  const removeNote = (note: CharacterNote) => {
    if (hasText(note) && !window.confirm('¿Eliminar esta nota?')) return;
    onChange(notes.filter((item) => item.id !== note.id));
  };

  return (
    <Panel title="Notas" className="notes-panel">
      <div className="stack">
        {visibleNotes.length === 0 && <p className="empty-state">Todavía no hay notas.</p>}
        {visibleNotes.map((note, index) => (
          <article className="trait-card note-card" key={note.id}>
            {editing ? (
              <>
                <label>
                  <span>Título <span className="sr-only">de la nota {index + 1}</span></span>
                  <input autoFocus={newNoteId === note.id} placeholder="Ej. Motivaciones del personaje" value={note.title}
                    onFocus={() => { if (newNoteId === note.id) setNewNoteId(null); }}
                    onChange={(event) => updateNote(note.id, { title: event.target.value })} />
                </label>
                <label>
                  <span>Texto <span className="sr-only">de la nota {index + 1}</span></span>
                  <textarea rows={4} placeholder="Escribí lo que quieras…" value={note.text}
                    onChange={(event) => updateNote(note.id, { text: event.target.value })} />
                </label>
                <button type="button" className="icon-button danger" aria-label={`Eliminar nota ${index + 1}`}
                  onClick={() => removeNote(note)}>Eliminar nota</button>
              </>
            ) : (
              <>
                <h3 className="trait-name">{note.title.trim() || 'Nota sin título'}</h3>
                {note.text.trim() && <p className="read-text">{note.text}</p>}
              </>
            )}
          </article>
        ))}
      </div>
      {editing && <button type="button" className="add-button" onClick={addNote}>+ Agregar nota</button>}
    </Panel>
  );
}
