/** Actual emulator pagination; synthetic venue data only. Never a real listing or publish operation. */
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8185');
const app = initializeApp({ projectId: 'demo-camellia' }, 'catalog-filter'),
  db = getFirestore(app),
  root = 'camellia_admin/release_phase1';
const server = await createServer({
    configFile: false,
    root: process.cwd(),
    server: { middlewareMode: true, hmr: false },
  }),
  uid = 'catalog-filter-owner',
  slugs = [];
let checks = 0;
const ok = (v, m) => {
  assert.ok(v, m);
  checks++;
};
try {
  const { PlaceService } = await server.ssrLoadModule('/lib/place/service.ts'),
    { parsePlaceCatalogFilter: parse } = await server.ssrLoadModule(
      '/lib/place/catalog-filter.ts',
    );
  const { PLACE_DEMO_DATA } = await server.ssrLoadModule('/data/place-demo.ts');
  const service = new PlaceService(db),
    batch = db.batch();
  for (let i = 0; i < 145; i++) {
    const slug = 'zz-catalog-' + String(i).padStart(3, '0');
    slugs.push(slug);
    const place = {
      ...PLACE_DEMO_DATA[0],
      slug,
      id: slug,
      name: 'LOCAL SYNTHETIC ' + i,
      area: i >= 110 ? '遅いページのエリア' : '最初のエリア',
      status: i === 120 ? 'suspended' : 'published',
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-01T00:00:00Z',
      category: i >= 110 ? '本屋' : 'カフェ',
      recommendedFor: ['quiet'],
      services: i >= 110 ? ['遅いページのサービス'] : [],
      budget: i % 2 ? { minYen: 0, maxYen: 500 } : undefined,
    };
    // Omit genuinely unknown structured facts; do not invent them for matching.
    if (place.budget === undefined) delete place.budget;
    batch.set(db.doc(root + '/places/' + slug), place);
    batch.set(db.doc(`camellia_users/${uid}/place_saves/${slug}`), {
      slug,
      saved: true,
    });
  }
  await batch.commit();
  const filter = parse(
    JSON.stringify({
      category: '本屋',
      area: '遅いページのエリア',
      service: '遅いページのサービス',
    }),
  );
  const found = [];
  let cursor,
    pages = 0,
    sawEmptyContinuation = false;
  do {
    const page = await service.list(cursor, undefined, filter);
    if (!page.places.length && page.nextCursor) sawEmptyContinuation = true;
    ok(page.places.length <= 20, 'bounded result size');
    found.push(...page.places);
    ok(
      page.nextCursor !== cursor || !page.nextCursor,
      'cursor advances even without matches',
    );
    cursor = page.nextCursor;
    pages++;
    assert.ok(pages < 10);
  } while (cursor);
  const expected = slugs.slice(110).filter((s) => s !== 'zz-catalog-120');
  ok(sawEmptyContinuation, 'no-match scan page still exposes a continuation');
  ok(
    found.length === 34 && new Set(found.map((p) => p.slug)).size === 34,
    'all matching published places across pages, without duplicates',
  );
  assert.deepEqual(
    found.map((p) => p.slug),
    expected,
  );
  checks++;
  ok(
    found.every(
      (p) => p.status === 'published' && p.area === '遅いページのエリア',
    ),
    'suspended/private candidates do not appear',
  );
  cursor = undefined;
  const saved = [];
  pages = 0;
  do {
    const page = await service.saved(uid, cursor, filter);
    saved.push(...page.places);
    cursor = page.nextCursor;
    assert.ok(++pages < 10);
  } while (cursor);
  assert.deepEqual(
    saved.map((p) => p.slug),
    expected,
  );
  checks++;
  ok(
    saved.every((p) => p.saved === true),
    'only own saved marks projected',
  );
  ok(
    (await service.saved('catalog-filter-other', undefined, filter)).places
      .length === 0,
    'another account cannot see saved choices',
  );
  const hard = parse(
    JSON.stringify({ area: '遅いページのエリア', maxBudgetYen: 500 }),
  );
  cursor = undefined;
  const prices = [];
  do {
    const page = await service.list(cursor, undefined, hard);
    prices.push(...page.places);
    cursor = page.nextCursor;
  } while (cursor);
  ok(
    prices.length === 17 && prices.every((p) => p.budget?.maxYen <= 500),
    'unknown price never satisfies a hard budget',
  );
  const suspended = db.doc(root + '/places/zz-catalog-111');
  await suspended.update({ status: 'suspended' });
  await assert.rejects(service.detail('zz-catalog-111'), { code: 'NOT_FOUND' });
  checks++;
  cursor = undefined;
  const refreshed = [];
  do {
    const page = await service.list(cursor, undefined, filter);
    refreshed.push(...page.places);
    cursor = page.nextCursor;
  } while (cursor);
  ok(
    !refreshed.some((p) => p.slug === 'zz-catalog-111'),
    'subsequent filtered list reflects suspension',
  );
  console.log(
    `PASS ${checks} catalog assertions: bounded cross-page filtering, empty-page continuation, exact completeness, unknown facts, saved owner scope and suspended visibility. Emulator fixtures only.`,
  );
} finally {
  const batch = db.batch();
  for (const slug of slugs) batch.delete(db.doc(root + '/places/' + slug));
  await batch.commit();
  await db.recursiveDelete(db.doc(`camellia_users/${uid}`));
  await server.close();
  await db.terminate();
  await deleteApp(app);
}
