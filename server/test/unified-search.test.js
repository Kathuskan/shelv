const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createUnifiedSearch, clarification, intentFor } = require('../services/unifiedSearch');
const catalog = [
  { record_id: 'roots', title: 'Roots', authors: 'Alex Haley', description: '' },
  { record_id: 'roots2', title: 'The roots of genetics', authors: 'Science writer' },
  { record_id: 'christie', title: 'The Murder of Roger Ackroyd', authors: 'Agatha Christie' },
];
function setup(overrides = {}) {
  const calls = [];
  const service = createUnifiedSearch({ catalog: () => catalog, findLocal: async () => [],
    vibe: { availability: async hits => hits.map(b => ({ ...b, availability: 'unavailable', availabilityLabel: 'Not listed on Shelv', listings: [] })),
      search: async q => { calls.push(q); return { indexVersion: 'test', items: [
        { record_id: 'unavailable', title: 'Quiet story', description: 'Friends help each other start again.', availability: 'unavailable', listings: [] },
        { record_id: 'available', title: 'Another story', description: 'A friendship grows.', availability: 'available', listings: [{ id: 'offer', price: 10, condition: 'New' }] },
      ] }; } }, ...overrides });
  return { service, calls };
}
test('Roots means the exact title and does not substitute related titles or semantic hits', async () => {
  const { service, calls } = setup();
  const data = await service.search('Roots');
  assert.deepEqual(data.items.map(b => b.record_id), ['roots']);
  assert.match(data.items[0].explanation, /Title matches/); assert.equal(calls.length, 0);
});
test('explicit author query finds the author across the full catalog without embeddings', async () => {
  const { service, calls } = setup();
  const data = await service.search('books by Agatha Christie');
  assert.deepEqual(data.items.map(b => b.record_id), ['christie']);
  assert.match(data.items[0].explanation, /Author matches/); assert.equal(calls.length, 0);
  assert.equal((await service.search('books by Unknown Author')).items.length, 0);
});
test('mood/topic requests use meaning, available matches come first, and explanations quote evidence', async () => {
  const { service, calls } = setup();
  for (const query of ['A comforting story about friendship', 'an easy book about genetics']) {
    const data = await service.search(query);
    assert.deepEqual(data.items.map(b => b.record_id), ['available', 'unavailable']);
    assert.match(data.items[0].explanation, /A friendship grows/);
  }
  assert.equal(calls.length, 2);
});
test('vague requests ask clarification, but known short titles do not', async () => {
  const { service, calls } = setup();
  assert.match((await service.search('gen')).clarification.question, /What do you mean/);
  assert.match((await service.search('books by')).clarification.question, /Which author/);
  assert.equal(calls.length, 0);
  assert.equal(clarification('It', intentFor('It'), true), null);
});
test('condition filters offers without discarding otherwise relevant books', async () => {
  const { service } = setup();
  const data = await service.search('a comforting story', 12, 'Used');
  assert.equal(data.availableCount, 0); assert.equal(data.items.length, 2);
  assert.ok(data.items.every(b => !b.listings.length));
});
test('unavailable semantic engine never masquerades as a successful mood search', async () => {
  const { service } = setup({ vibe: { availability: async hits => hits.map(b => ({...b, listings: [], availability: 'unavailable'})),
    search: async () => { const e = new Error('down'); e.status = 503; throw e; } } });
  await assert.rejects(service.search('a comforting story'), { status: 503 });
  const data = await service.search('genetics');
  assert.match(data.notice, /matches only/); assert.equal(data.items[0].record_id, 'roots2');
});

test('public search validates requests without login; recommendation and admin routes still require login', async () => {
  const createApp = require('../app');
  const { once } = require('node:events');
  const server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    assert.equal((await fetch(base + '/api/v1/search?q=')).status, 422);
    assert.equal((await fetch(base + '/api/v1/recommendations')).status, 401);
    assert.equal((await fetch(base + '/api/v1/vibe-catalog/example')).status, 401);
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test('semantic results from a different catalog snapshot are rejected', async () => {
  const snapshot = [...catalog]; snapshot.inputSha256 = 'expected-hash';
  const { service } = setup({ catalog: () => snapshot });
  await assert.rejects(service.search('A comforting story'), error => error.status === 503 && /updating its catalog/.test(error.message));
});
