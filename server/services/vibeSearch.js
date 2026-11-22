const { HttpError } = require('../lib/validation');
const Book = require('../models/Book');
const { eligibleSeller } = require('./orders');
const crypto = require('crypto');

// Validate checksums and compare ISBN-10/13 as one edition identifier.
function isbn13(value) {
  let s = String(value || '').replace(/[\s-]/g, '').toUpperCase();
  if (/^\d{9}[\dX]$/.test(s)) {
    if ([...s].reduce((n, c, i) => n + (c === 'X' ? 10 : Number(c)) * (10 - i), 0) % 11) return null;
    s = '978' + s.slice(0, 9);
    s += String((10 - [...s].reduce((n, c, i) => n + Number(c) * (i % 2 ? 3 : 1), 0) % 10) % 10);
  }
  if (!/^\d{13}$/.test(s) || !/^(978|979)/.test(s)) return null;
  return [...s].reduce((n, c, i) => n + Number(c) * (i % 2 ? 3 : 1), 0) % 10 === 0 ? s : null;
}
const norm = value => String(value || '').normalize('NFC').trim().toLowerCase();
const identityFingerprint = listing => crypto.createHash('sha256').update(JSON.stringify(
  ['title', 'author', 'isbn', 'language', 'edition'].map(k => norm(listing[k])))).digest('hex');
const catalogFingerprint = book => crypto.createHash('sha256').update(JSON.stringify(
  ['title', 'authors', 'isbn10', 'isbn13', 'language', 'edition'].map(k => norm(book[k])))).digest('hex');
function matches(book, listing) {
  // Admin-reviewed links cover books whose source metadata lacks an ISBN.
  if (listing.catalogRecordIds?.includes(book.record_id)
      && listing.catalogMatchFingerprint === identityFingerprint(listing)
      && listing.catalogMatchEvidence?.[book.record_id] === catalogFingerprint(book)) return 'reviewed_link';
  const isbn = isbn13(listing.isbn);
  if (!isbn || ![book.isbn10, book.isbn13].some(value => isbn13(value) === isbn)) return null;
  if (book.language && listing.language && norm(book.language) !== norm(listing.language)) return null;
  if (book.edition && listing.edition && norm(book.edition) !== norm(listing.edition)) return null;
  return 'isbn';
}
function attachAvailability(hits, listings) {
  return hits.map(book => {
    const linked = listings.filter(listing => listing.listingType === 'Sale'
      && listing.status === 'active' && eligibleSeller(listing.seller) && matches(book, listing));
    const offers = linked.filter(listing => listing.stock > 0)
      .map(listing => ({ id: String(listing._id), title: listing.title, price: listing.price,
        stock: listing.stock, condition: listing.condition, seller: listing.seller.name,
        matchMethod: matches(book, listing) }))
      .sort((a, b) => a.price - b.price || a.id.localeCompare(b.id));
    return { ...book, availability: offers.length ? 'available' : 'unavailable',
      availabilityLabel: offers.length ? 'Available on Shelv' : linked.length ? 'Currently unavailable' : 'Not listed on Shelv',
      availabilityNote: !linked.length ? 'No verified seller listing is linked to this book.' : '', listings: offers };
  });
}
function createVibeSearch({ fetchImpl = fetch, loadListings = hits => Book.find({
  listingType: 'Sale', status: 'active',
  $or: [
    { catalogRecordIds: { $in: hits.map(b => b.record_id) } },
    { isbnCanonical: { $in: [...new Set(hits.flatMap(b => [isbn13(b.isbn10), isbn13(b.isbn13)]).filter(Boolean))] } },
  ],
}).select('title author isbn language edition price stock condition listingType status seller catalogRecordIds catalogMatchFingerprint catalogMatchEvidence')
  .populate('seller', 'name role sellerStatus').lean() } = {}) {
  async function request(path, body) {
    const base = process.env.VIBE_SEARCH_URL;
    const token = process.env.VIBE_SERVICE_TOKEN;
    if (!base || !token) throw new HttpError(503, 'Topic and mood search is not available yet. You can still enter an exact title or author here.');
    try {
      const response = await fetchImpl(new URL(path, base), {
        method: body ? 'POST' : 'GET', redirect: 'error',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000),
      });
      if (response.status === 404) throw new HttpError(404, 'Catalog book not found.');
      if (response.status === 422) throw new HttpError(422, 'Please shorten your vibe search.');
      if (!response.ok) throw new Error('Retrieval unavailable');
      return await response.json();
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new HttpError(503, 'Topic and mood search is temporarily unavailable. You can still enter an exact title or author here.');
    }
  }
  return {
    catalog: id => request(`/catalog/${encodeURIComponent(id)}`),
    async availability(hits) {
      return attachAvailability(hits, hits.length ? await loadListings(hits) : []);
    },
    async search(query, limit) {
      // Relevance is computed against the entire index BEFORE availability.
      const result = await request('/search', { query, k: limit });
      if (!Array.isArray(result.results) || result.results.length > limit
          || result.results.some(b => !b.record_id || typeof b.title !== 'string')) {
        throw new HttpError(503, 'Vibe search returned an invalid response.');
      }
      const items = attachAvailability(result.results, result.results.length ? await loadListings(result.results) : []);
      return { query, indexVersion: result.index_version, catalogHash: result.catalog_sha256, items,
        availableCount: items.filter(b => b.availability === 'available').length,
        unavailableCount: items.filter(b => b.availability === 'unavailable').length };
    },
  };
}
module.exports = { createVibeSearch, attachAvailability, isbn13, matches, identityFingerprint, catalogFingerprint };
