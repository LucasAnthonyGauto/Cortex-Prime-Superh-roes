import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { OnlineEditor } from './App';
import { campaignClient, createCloudSheet, loadCampaign, openCloudSheet, updateCloudSheet } from './campaignApi';
import type { CloudSheet } from './campaignApi';
import { Panel } from './components';
import { createEmptyCharacter, hasCharacterContent } from './model';
import { readCharacter } from './storage';

type CampaignData = NonNullable<Awaited<ReturnType<typeof loadCampaign>>>;

export function Campaign({ onExit, renderSheet }: {
  onExit: () => void;
  renderSheet: (sheet: OnlineEditor) => ReactNode;
}) {
  const [session, setSession] = useState<Session | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [campaign, setCampaign] = useState<CampaignData | null>(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<CloudSheet | null>(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const revision = useRef(0);
  const userId = session?.user.id;
  const selectedId = selected?.id;

  useEffect(() => {
    const { data } = campaignClient().auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setCheckingSession(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userId || selectedId) return;
    let active = true;
    setCampaign(null);
    setLoading(true);
    loadCampaign(userId).then((data) => {
      if (active) setCampaign(data);
    }).catch(() => {
      if (active) setNotice('No se pudo cargar la campaña. Podés volver a intentar.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [userId, selectedId, refresh]);

  const perform = async (action: () => Promise<void>, fallback: string) => {
    setBusy(true);
    setNotice('');
    try {
      await action();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : fallback);
    } finally {
      setBusy(false);
    }
  };

  const signIn = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    void perform(async () => {
      const { error } = await campaignClient().auth.signInWithPassword({
        email: String(fields.get('email')).trim(),
        password: String(fields.get('password')),
      });
      if (error) throw new Error('No pudimos iniciar sesión. Revisá el correo y la contraseña o pedile al director que habilite tu cuenta.');
    }, 'No se pudo iniciar sesión.');
  };

  const open = (sheet: CloudSheet) => {
    revision.current = sheet.revision;
    setSelected(sheet);
  };

  if (selected) {
    return renderSheet({
      id: selected.id,
      character: selected.character,
      readOnly: Boolean(userId && selected.ownerId !== userId),
      onBack: () => { setSelected(null); setNotice(''); },
      save: async (character) => {
        if (!userId || selected.ownerId !== userId) throw new Error('Tu sesión ya no permite editar esta ficha. Exportá tus cambios antes de salir.');
        revision.current = await updateCloudSheet(selected.id, revision.current, character);
      },
    });
  }

  return (
    <div className="app-shell campaign-shell">
      <main>
        <nav className="cloud-sheet-nav" aria-label="Campaña">
          <button type="button" className="secondary-button" disabled={busy} onClick={onExit}>Volver a mi ficha local</button>
          {session && <button type="button" className="secondary-button" disabled={busy} onClick={() => void perform(async () => {
            const { error } = await campaignClient().auth.signOut({ scope: 'local' });
            if (error) throw error;
            setCampaign(null);
          }, 'No se pudo cerrar la sesión.')}>Cerrar sesión</button>}
        </nav>
        {notice && <p className="notice" role="status">{notice}</p>}
        <Panel title={campaign?.role === 'admin' ? 'Administración de la campaña' : 'Fichas en línea'} className="campaign-panel">
          {checkingSession || loading ? <p className="empty-state" role="status">Cargando…</p> : !session ? (
            <form className="campaign-login" onSubmit={signIn}>
              <label>Correo <input name="email" type="email" autoComplete="username" required /></label>
              <label>Contraseña <input name="password" type="password" autoComplete="current-password" required /></label>
              <button type="submit" className="primary-button" disabled={busy}>{busy ? 'Ingresando…' : 'Iniciar sesión'}</button>
            </form>
          ) : !campaign ? (
            <div className="stack">
              <p className="read-text">{notice ? 'No se pudo comprobar tu acceso.' : 'Esta cuenta todavía no tiene acceso a la campaña.'}</p>
              <button type="button" className="secondary-button" onClick={() => { setNotice(''); setRefresh((value) => value + 1); }}>Volver a comprobar</button>
            </div>
          ) : (
            <>
              <div className="campaign-actions">
                <button type="button" className="primary-button" disabled={busy} onClick={() => void perform(
                  async () => open(await createCloudSheet(createEmptyCharacter())), 'No se pudo crear la ficha.'
                )}>Nueva ficha en línea</button>
                <button type="button" className="secondary-button" disabled={busy} onClick={() => void perform(async () => {
                  const local = readCharacter(localStorage);
                  if (!hasCharacterContent(local)) throw new Error('Todavía no hay una ficha local con contenido para copiar.');
                  open(await createCloudSheet(local));
                }, 'No se pudo copiar la ficha local.')}>Subir copia de mi ficha local</button>
              </div>
              <div className="stack">
                {campaign.characters.length === 0 && <p className="empty-state">Todavía no hay fichas en línea.</p>}
                {campaign.characters.map((item) => <div className="campaign-row" key={item.id}>
                  <div>
                    <h3 className="trait-name">{item.name?.trim() || 'Personaje sin nombre'}</h3>
                    {item.player_name?.trim() && <span className="read-text">{item.player_name}</span>}
                  </div>
                  <button type="button" className="secondary-button" disabled={busy} onClick={() => void perform(
                    async () => open(await openCloudSheet(item.id)), 'No se pudo abrir la ficha.'
                  )}>{item.owner_id === userId ? 'Abrir' : 'Ver ficha'}</button>
                </div>)}
              </div>
            </>
          )}
        </Panel>
      </main>
    </div>
  );
}
