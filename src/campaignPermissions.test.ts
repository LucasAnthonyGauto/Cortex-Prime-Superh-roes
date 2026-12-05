import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it } from 'vitest';
import campaignSchema from '../supabase/migrations/202612050001_campaign.sql?raw';

const [player, otherPlayer, admin, outsider] = Array.from({ length: 4 }, (_, index) =>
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
    grant usage on schema auth to authenticated;
  `);
  await database.exec(campaignSchema);
  for (const id of [player, otherPlayer, admin, outsider]) {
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
