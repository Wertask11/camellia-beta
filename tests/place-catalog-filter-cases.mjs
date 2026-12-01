import assert from 'node:assert/strict';
import { createServer } from 'vite';
const server = await createServer({
  configFile: false,
  root: process.cwd(),
  server: { middlewareMode: true, hmr: false },
});
try {
  const {
    parsePlaceCatalogFilter: parse,
    serializePlaceCatalogFilter: serialize,
    matchesPlaceCatalogFilter: matches,
  } = await server.ssrLoadModule('/lib/place/catalog-filter.ts');
  const { PLACE_DEMO_DATA } = await server.ssrLoadModule('/data/place-demo.ts');
  assert.deepEqual(parse(undefined), {});
  assert.deepEqual(parse('{}'), {});
  assert.equal(serialize({ area: ' ', walkIn: false }), '');
  const conditions = {
    area: ' 福岡市 ',
    category: 'カフェ',
    sector: 'food',
    intent: 'quiet',
    maxBudgetYen: 1000,
    maxMinutes: 60,
    walkIn: true,
    service: ' 読書 ',
    openAt: new Date('2026-12-01T03:00:00Z'),
  };
  const result = parse(serialize(conditions));
  assert.equal(result.area, '福岡市');
  assert.equal(result.service, '読書');
  assert.equal(result.openAt.toISOString(), '2026-12-01T03:00:00.000Z');
  for (const raw of [
    'null',
    '[]',
    'true',
    '{bad',
    JSON.stringify({ where: 'uid' }),
    JSON.stringify({ category: 'admin' }),
    JSON.stringify({ intent: '__proto__' }),
    JSON.stringify({ sector: 'constructor' }),
    JSON.stringify({ maxBudgetYen: -1 }),
    JSON.stringify({ maxMinutes: 1.5 }),
    JSON.stringify({ walkIn: 'true' }),
    JSON.stringify({ area: 'a'.repeat(81) }),
    JSON.stringify({ service: 'a'.repeat(61) }),
    JSON.stringify({ openAt: 'yesterday' }),
    JSON.stringify({ openAt: '2026-12-01' }),
    'a'.repeat(2049),
  ])
    assert.throws(() => parse(raw), /INVALID_PLACE_FILTER/);
  assert.throws(() => parse(['{}']), /INVALID_PLACE_FILTER/);
  const base = {
    ...PLACE_DEMO_DATA[0],
    category: 'カフェ',
    recommendedFor: ['quiet'],
    area: '福岡市',
    budget: { minYen: 0, maxYen: 1000 },
    durationMinutes: 60,
    reservation: 'optional',
    services: ['読書'],
    weeklyHours: [{ day: 2, start: 600, end: 780 }],
  };
  assert.ok(matches(base, result));
  assert.equal(
    matches(
      { ...base, weeklyHours: [{ day: 2, start: 600, end: 720 }] },
      result,
    ),
    false,
    'scheduled closing time is exclusive',
  );
  for (const changed of [
    { budget: undefined },
    { durationMinutes: undefined },
    { reservation: 'unknown' },
    { weeklyHours: undefined },
    { services: [] },
    { area: '別エリア' },
    { recommendedFor: ['move'] },
    { category: '美容' },
  ])
    assert.equal(matches({ ...base, ...changed }, result), false);
  console.log(
    'PASS strict public filter allowlist, no arbitrary predicates, normalized dates/text, unknown facts excluded. Synthetic only.',
  );
} finally {
  await server.close();
}

// Public API parser and scan rate boundary. No Firebase/claims/provider connection.
const oldFlag = process.env.CAMELLIA_PLACE_ENABLED,
  oldBatch = process.env.CAMELLIA_PLACE_INTRODUCTION_BATCH;
process.env.CAMELLIA_PLACE_ENABLED = 'true';
delete process.env.CAMELLIA_PLACE_INTRODUCTION_BATCH;
globalThis.catalogApiFixture = { allowed: true, calls: [] };
const apiServer = await createServer({
  configFile: false,
  root: process.cwd(),
  server: { middlewareMode: true, hmr: false },
  plugins: [
    {
      name: 'catalog-api-only',
      enforce: 'pre',
      resolveId(id) {
        if (id.endsWith('/server/admin.js')) return '\0catalog-api-admin';
        if (id.endsWith('/server/shared-limit.js')) return '\0catalog-api-rate';
        if (id.endsWith('/place/service.js')) return '\0catalog-api-service';
      },
      load(id) {
        if (id === '\0catalog-api-admin')
          return 'export const SERVER_ROOT="camellia_admin/release_phase1";export const adminConfigured=()=>true;export const serverAdmin=()=>({db:{},auth:{}});';
        if (id === '\0catalog-api-rate')
          return 'export const createSharedRateLimiter=()=>({take:async()=>globalThis.catalogApiFixture.allowed});';
        if (id === '\0catalog-api-service')
          return 'export class PlaceError extends Error{constructor(status,code){super(code);this.status=status;this.code=code;}}export class PlaceService{constructor(){}async list(cursor,operator,filter){globalThis.catalogApiFixture.calls.push({cursor,operator,filter});return {places:[]};}async withSaved(p){return p;}}';
      },
    },
  ],
});
try {
  const handler = (await apiServer.ssrLoadModule('/api/camellia/place.ts'))
    .default;
  const request = async (query) => {
    let result;
    await handler(
      { method: 'GET', headers: {}, query },
      {
        setHeader() {},
        status(status) {
          return {
            json(body) {
              result = { status, body };
            },
          };
        },
      },
    );
    return result;
  };
  assert.equal(
    (await request({ filter: JSON.stringify({ maxBudgetYen: 1000 }) })).status,
    200,
  );
  assert.equal(globalThis.catalogApiFixture.calls.length, 1);
  assert.equal(globalThis.catalogApiFixture.calls[0].filter.maxBudgetYen, 1000);
  for (const filter of [JSON.stringify({ where: 'private' }), ['{}'], 'null'])
    assert.equal((await request({ filter })).status, 400);
  assert.equal(
    globalThis.catalogApiFixture.calls.length,
    1,
    'invalid predicates never reach the catalog scan',
  );
  globalThis.catalogApiFixture.allowed = false;
  assert.equal(
    (await request({ filter: JSON.stringify({ maxBudgetYen: 1000 }) })).status,
    429,
  );
  assert.equal(
    globalThis.catalogApiFixture.calls.length,
    1,
    'global rate refusal precedes the expensive public scan',
  );
  console.log(
    'PASS public filter API allowlist and pre-scan shared rate refusal; injected transport/dependencies only.',
  );
} finally {
  await apiServer.close();
  delete globalThis.catalogApiFixture;
  if (oldFlag === undefined) delete process.env.CAMELLIA_PLACE_ENABLED;
  else process.env.CAMELLIA_PLACE_ENABLED = oldFlag;
  if (oldBatch === undefined)
    delete process.env.CAMELLIA_PLACE_INTRODUCTION_BATCH;
  else process.env.CAMELLIA_PLACE_INTRODUCTION_BATCH = oldBatch;
}
