const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { once } = require('node:events');
const { createVibeSearch, attachAvailability, isbn13, matches, identityFingerprint, catalogFingerprint } = require('../services/vibeSearch');
const router = require('../routes/vibeSearch');
const seller = { name: 'Seller', role: 'seller', sellerStatus: 'approved' };
const hit = { record_id: 'catalog-a', title: 'Peace', isbn13: '9780306406157', language: 'Tamil', edition: '1', similarity: .8 };
const listing = { _id: 'listing-a', title: 'Peace', author: 'Writer', isbn: '0-306-40615-2', language: 'Tamil', edition: '1',
  listingType: 'Sale', status: 'active', stock: 2, price: 500, condition: 'New', seller };

test('ISBN checksums, ISBN10 conversion, and edition/language conflicts', () => {
  assert.equal(isbn13('0-306-40615-2'), '9780306406157');
  assert.equal(isbn13('9780306406158'), null);
  assert.equal(isbn13('0000000000000'), null);
  assert.equal(matches(hit, listing), 'isbn');
  assert.equal(matches(hit, { ...listing, language: 'English' }), null);
  assert.equal(matches(hit, { ...listing, edition: '2' }), null);
});

test('rank order survives availability; no title-only false matches', () => {
  const other = { ...hit, record_id: 'unavailable', isbn13: '', similarity: .99 };
  const results = attachAvailability([other, hit], [listing]);
  assert.deepEqual(results.map(r => r.record_id), ['unavailable', 'catalog-a']);
  assert.equal(results[0].availability, 'unavailable');
  assert.equal(results[1].listings[0].id, 'listing-a');
  for (const change of [{ stock: 0 }, { status: 'archived' }, { listingType: 'Rent' },
    { seller: { ...seller, sellerStatus: 'pending' } }, { seller: null }]) {
    assert.equal(attachAvailability([hit], [{ ...listing, ...change }])[0].availability, 'unavailable');
  }
});

test('reviewed links work without ISBN and expire on identity edits, not stock edits', () => {
  const linked = { ...listing, isbn: '', catalogRecordIds: ['catalog-a'] };
  linked.catalogMatchFingerprint = identityFingerprint(linked);
  linked.catalogMatchEvidence = { 'catalog-a': catalogFingerprint(hit) };
  assert.equal(matches(hit, linked), 'reviewed_link');
  assert.equal(matches(hit, { ...linked, title: 'Other book' }), null);
  assert.equal(matches(hit, { ...linked, stock: 3 }), 'reviewed_link');
  assert.equal(matches({ ...hit, title: 'Corrected identity' }, linked), null);
});

test('HTTP search validates input, uses retrieval first, checks current stock on each request, handles outage', async () => {
  const oldUrl = process.env.VIBE_SEARCH_URL, oldToken = process.env.VIBE_SERVICE_TOKEN;
  process.env.VIBE_SEARCH_URL = 'http://127.0.0.1:8010'; process.env.VIBE_SERVICE_TOKEN = 'test-token';
  let stock = 2, fail = false;
  const calls = [];
  const service = createVibeSearch({
    fetchImpl: async (url, options) => {
      calls.push('retrieve');
      assert.equal(String(url), 'http://127.0.0.1:8010/search');
      assert.deepEqual(JSON.parse(options.body), { query: 'peaceful books', k: 12 });
      if (fail) throw new Error('Unavailable');
      return { ok: true, status: 200, json: async () => ({ index_version: 'v2', results: [hit] }) };
    },
    loadListings: async () => { calls.push('availability'); return [{ ...listing, stock }]; },
  });
  const app = express(); app.use('/api/v1', router(service));
  app.use((err, _req, res, _next) => res.status(err.status || 500).json({ message: err.message }));
  const server = app.listen(0, '127.0.0.1'); await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}/api/v1/vibe-search`;
  try {
    assert.equal((await fetch(url)).status, 422);
    let response = await fetch(url + '?q=peaceful%20books');
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal((await response.json()).availableCount, 1);
    stock = 0;
    assert.equal((await (await fetch(url + '?q=peaceful%20books')).json()).unavailableCount, 1);
    assert.deepEqual(calls, ['retrieve', 'availability', 'retrieve', 'availability']);
    fail = true;
    assert.equal((await fetch(url + '?q=peaceful%20books')).status, 503);
    assert.equal((await fetch(url + '?q=x&limit=100')).status, 422);
  } finally {
    await new Promise(resolve => server.close(resolve));
    if (oldUrl === undefined) delete process.env.VIBE_SEARCH_URL; else process.env.VIBE_SEARCH_URL = oldUrl;
    if (oldToken === undefined) delete process.env.VIBE_SERVICE_TOKEN; else process.env.VIBE_SERVICE_TOKEN = oldToken;
  }
});
