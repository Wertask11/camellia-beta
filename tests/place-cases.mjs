import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
const root = process.cwd(),
  server = await createServer({
    configFile: false,
    root,
    resolve: { alias: { '@': root } },
    server: { middlewareMode: true, hmr: false },
  });
try {
  const { validatePlace, safePlaceUrl } = await server.ssrLoadModule(
    '/lib/place/model.ts',
  );
  const draft = {
    slug: 'fixture-only',
    name: '掲載検証用（架空・非公開）',
    category: '本屋',
    region: '福岡県',
    area: '福岡市',
    officialUrl: 'https://example.com/',
  };
  assert.equal(
    validatePlace({ ...draft, status: 'published', uid: 'PRIVATE' }).status,
    undefined,
  );
  // Introduction listings: public info only, so no photos, partnership, ads or benefits.
  assert.equal(validatePlace(draft).listingType, 'listing');
  assert.equal(validatePlace(draft).menuUrl,'');
  assert.equal(validatePlace({...draft,menuUrl:'https://example.com/menu'}).menuUrl,'https://example.com/menu');
  for(const menuUrl of ['javascript:alert(1)','http://example.com/menu','https://u:p@example.com/menu'])assert.throws(()=>validatePlace({...draft,menuUrl}),/INVALID_PLACE/);
  assert.equal(validatePlace({ ...draft, listingType: 'introduction' }).listingType, 'introduction');
  assert.equal(validatePlace({ ...draft, listingType: 'other' }).listingType, 'listing');
  for (const extra of [
    { imageUrls: ['https://example.com/photo.jpg'] },
    { partnerStatus: 'partner' },
    { sponsored: true },
    { specialOffer: '10%オフ' },
    { benefits: [{ id: 'b', title: '特典', conditions: '条件', eligible: 'all', validFrom: '2026-01-01', validUntil: '2027-01-01' }] },
  ])
    assert.throws(() => validatePlace({ ...draft, listingType: 'introduction', ...extra }), /INVALID_PLACE/);
  // Medical institutions and therapeutic claims are never listed (legal review 2026-11-25).
  for (const extra of [{ name: '〇〇美容クリニック' }, { name: '〇〇整骨院' }, { shortDescription: '肩こりが治る' }, { experience: '治療のような体験' }, { services: ['診断'] }, { tags: ['効能'] }])
    assert.throws(() => validatePlace({ ...draft, ...extra }), /INVALID_PLACE/, JSON.stringify(extra));
  assert.equal(validatePlace({ ...draft, shortDescription: '静かに本を選べる場所' }).shortDescription, '静かに本を選べる場所');
  const { placeCorrectionMailto } = await server.ssrLoadModule('/lib/place/model.ts');
  const mail = placeCorrectionMailto({ name: '掲載検証用', slug: 'fixture-only' });
  assert.ok(mail.startsWith('mailto:') && decodeURIComponent(mail).includes('fixture-only'));
  for (const url of [
    'javascript:alert(1)',
    'http://example.com/',
    'https://localhost/',
    'https://127.0.0.1/',
    'https://u:p@example.com',
  ])
    assert.throws(() => safePlaceUrl(url));
  assert.throws(() =>
    validatePlace({ ...draft, recommendedFor: ['diagnose'] }),
  );
  assert.throws(() => validatePlace({ ...draft, description: '必ず治る' }));
  assert.equal(validatePlace(draft).partnerStatus, 'none');
  const { sanitizeEventProperties } = await server.ssrLoadModule(
    '/lib/analytics/posthog.ts',
  );
  const { emptyState } = await server.ssrLoadModule(
    '/hooks/useCamelliaStore.ts',
  );
  for (const name of [
    'place_view',
    'place_save',
    'place_external_open',
    'place_booking_open',
    'place_map_open',
  ]) {
    const props = sanitizeEventProperties(
      {
        name,
        id: 'e',
        properties: {
          place_id: 'public-slug',
          mood: 'PRIVATE',
          text: 'PRIVATE',
          name: 'PRIVATE',
          uid: 'PRIVATE',
        },
      },
      emptyState(),
    );
    assert.ok(!JSON.stringify(props).includes('PRIVATE'));
  }
  const { PLACE_DEMO_DATA } = await server.ssrLoadModule('/data/place-demo.ts');
  assert.equal(PLACE_DEMO_DATA.length, 3);
  for (const demo of PLACE_DEMO_DATA) {
    assert.equal(demo.status, 'draft');
    assert.ok(demo.name.includes('デモ'));
    for (const key of ['officialUrl', 'instagramUrl', 'bookingUrl', 'mapUrl'])
      assert.equal(demo[key], '');
    assert.equal(demo.sponsored, false);
    assert.equal(demo.partnerStatus, 'none');
  }
  const {DiscoverScreen} = await server.ssrLoadModule('/screens/DiscoverScreen.tsx');
  const noop=()=>{};
  const html=renderToStaticMarkup(createElement(DiscoverScreen,{state:emptyState(),onCategory:noop,onOpenAction:noop,onOpenSecondary:noop}));
  assert.ok(html.includes('デモ') && html.includes('Place'), 'Place demo has a Discover entry while real publishing stays disabled');
  assert.ok(!html.includes('Place（準備中）'));
  console.log(
    'Place validation and privacy boundaries PASS. No real place published.',
  );
} finally {
  await server.close();
}
