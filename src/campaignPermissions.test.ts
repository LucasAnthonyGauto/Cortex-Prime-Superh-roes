import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it } from 'vitest';
import campaignSchema from '../supabase/migrations/202612050001_campaign.sql?raw';

const [player, otherPlayer, admin, outsider, firstBrowser, secondBrowser] = Array.from({ length: 6 }, (_, index) =>
  `10000000-0000-4000-8000-00000000000${index + 1}`
);
let database: PGlite;

beforeAll(async () => {
  database = new PGlite();
  await database.exec(`
    create role authenticated;
    create role anon;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create function auth.jwt() returns jsonb language sql stable
      as $$ select current_setting('request.jwt.claims', true)::jsonb $$;
    grant usage on schema auth to authenticated;
  `);
  await database.exec(campaignSchema);
  for (const id of [player, otherPlayer, admin, outsider, firstBrowser, secondBrowser]) {
    await database.query('insert into auth.users (id) values ($1)', [id]);
  }
  for (const [id, role] of [[player, 'player'], [otherPlayer, 'player'], [admin, 'admin']]) {
    await database.query('insert into public.campaign_members (user_id, role) values ($1, $2)', [id, role]);
  }
  await database.query(
    `insert into public.campaign_characters (owner_id, document)
      values ($1, '{"schemaVersion":2,"name":"Primera"}'), ($2, '{"schemaVersion":2,"name":"Segunda"}')`,
    [player, otherPlayer],
  );
});

afterAll(async () => { await database?.close(); });

async function asUser(id: string) {
  await database.exec('reset role; set role authenticated');
  await database.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
  await database.query("select set_config('request.jwt.claims', $1, false)", [
    JSON.stringify({ is_anonymous: id === firstBrowser || id === secondBrowser }),
  ]);
}

it('un jugador solo ve y edita sus propias fichas y no puede cambiar roles', async () => {
  await asUser(player);
  const query = await database.query('select name from public.campaign_characters order by name');
  expect(query.rows).toEqual([{ name: 'Primera' }]);
  const update = await database.query(
    `update public.campaign_characters set document = '{"schemaVersion":2,"name":"Actualizada"}'
      where owner_id = $1 returning revision`, [player]
  );
  expect(update.rows).toEqual([{ revision: 1 }]);
  await expect(database.query("update public.campaign_members set role = 'admin'")).rejects.toThrow(/permission denied/);
  await expect(database.query(
    `insert into public.campaign_characters (owner_id, document) values ($1, '{"schemaVersion":2}')`, [otherPlayer]
  )).rejects.toThrow(/permission denied/);
});

it('el administrador puede leer a los jugadores y no puede editar fichas ajenas', async () => {
  await asUser(admin);
  const query = await database.query('select name from public.campaign_characters');
  expect(query.rows).toHaveLength(2);
  const update = await database.query(
    `update public.campaign_characters set document = '{"schemaVersion":2,"name":"Bloqueada"}'
      where owner_id = $1 returning id`, [player]
  );
  expect(update.rows).toEqual([]);
});

it('una cuenta sin acceso a la campaña y un visitante no pueden leer las fichas', async () => {
  await asUser(outsider);
  expect((await database.query('select id from public.campaign_characters')).rows).toEqual([]);
  await expect(database.query(
    `insert into public.campaign_characters (document) values ('{"schemaVersion":2}')`
  )).rejects.toThrow(/row-level security/);
  await database.exec('reset role; set role anon');
  await expect(database.query('select id from public.campaign_characters')).rejects.toThrow(/permission denied/);
});

it('guarda una ficha por navegador sin exponer la edición ni la lectura a otros jugadores', async () => {
  const sql = await import('../supabase/migrations/202612050002_browser_characters.sql?raw');
  await database.exec('reset role');
  await database.exec(sql.default);
  await asUser(firstBrowser);
  await database.query('select public.save_browser_character($1)', [{ schemaVersion: 2, name: 'Primera versión' }]);
  await database.query('select public.save_browser_character($1)', [{ schemaVersion: 2, name: 'Segunda versión' }]);
  expect((await database.query('select name, revision from public.campaign_characters')).rows)
    .toEqual([{ name: 'Segunda versión', revision: 1 }]);
  await expect(database.query("insert into public.campaign_characters (document) values ('{\"schemaVersion\":2}')"))
    .rejects.toThrow(/row-level security/);
  await asUser(secondBrowser);
  expect((await database.query('select name from public.campaign_characters')).rows).toEqual([]);
  await asUser(admin);
  const managed = await database.query('select name from public.campaign_characters where browser_sheet');
  expect(managed.rows).toEqual([{ name: 'Segunda versión' }]);
  await expect(database.query('select public.save_browser_character($1)', [{ schemaVersion: 2 }]))
    .rejects.toThrow(/Only a browser session/);
});

it('migra la ficha previa al primer lugar y limita un navegador a diez personajes', async () => {
  const sql = await import('../supabase/migrations/202612050003_browser_roster.sql?raw');
  await database.exec('reset role');
  await database.exec(sql.default);
  await asUser(firstBrowser);
  expect((await database.query('select name, browser_slot from public.campaign_characters')).rows)
    .toEqual([{ name: 'Segunda versión', browser_slot: 1 }]);
  for (let slot = 2; slot <= 10; slot++) {
    await database.query('select public.save_browser_character_slot($1, $2)', [slot, { schemaVersion: 2, name: `PJ ${slot}` }]);
  }
  await expect(database.query('select public.save_browser_character_slot($1, $2)', [11, { schemaVersion: 2 }]))
    .rejects.toThrow(/between 1 and 10/);
  await database.query('select public.save_browser_character($1)', [{ schemaVersion: 2, name: 'Actualizada desde la página anterior' }]);
  expect((await database.query('select browser_slot from public.campaign_characters')).rows).toHaveLength(10);
  await asUser(secondBrowser);
  expect((await database.query('select browser_slot from public.campaign_characters')).rows).toEqual([]);
});
