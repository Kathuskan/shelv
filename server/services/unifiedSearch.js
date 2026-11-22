const fs = require('fs');
const path = require('path');
const Book = require('../models/Book');
const { eligibleSeller } = require('./orders');
const { createVibeSearch } = require('./vibeSearch');
const { HttpError } = require('../lib/validation');
const normalize = s => String(s || '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
const escapeRegex = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
let cache;
function loadCatalog() {
  const file = process.env.VIBE_CATALOG_PATH || path.resolve(__dirname, '../../data/vibe_search/catalog-search.json');
  try {
    const mtime = fs.statSync(file).mtimeMs;
    if (!cache || cache.file !== file || cache.mtime !== mtime) {
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (data.schemaVersion !== 1 || !Array.isArray(data.books)) throw new Error('Invalid catalog');
      data.books.inputSha256 = data.inputSha256;
      cache = { file, mtime, books: data.books };
    }
    return cache.books;
  } catch { throw new HttpError(503, 'The book catalog is temporarily unavailable. Please try again.'); }
}
function intentFor(query) {
  const author = query.match(/^(?:books?\s+(?:written\s+)?by|author\s*:)\s*(.*)$/i);
  if (author) return { kind: 'author', term: author[1].trim() };
  const title = query.match(/^(?:title\s*:|(?:find\s+)?(?:a\s+|the\s+)?book\s+(?:called|titled))\s*(.*)$/i);
  return title ? { kind: 'title', term: title[1].trim().replace(/^["“]|["”]$/g, '') }
    : { kind: 'auto', term: query.trim() };
}
function clarification(query, intent, hasExactMatch) {
  if (hasExactMatch) return null;
  const term = normalize(intent.term);
  if (intent.kind !== 'auto' && !term) return { question: `Which ${intent.kind} do you mean?`, suggestions: [] };
  if (term === 'gen') return { question: 'What do you mean by “gen”?', suggestions: ['An easy book about genetics', 'Books about gender', 'Help me explore a genre'] };
  if (/^(?:books?|something|anything|recommend a book|suggest a book|help me explore a genre)$/.test(term)
      || /^[\p{L}\p{M}\p{N}]{1,2}$/u.test(term) || !term) {
    return { question: 'Do you have a title or author in mind, or a topic or feeling you want to explore?',
      suggestions: ['A comforting story about friendship', 'An easy book about genetics'] };
  }
  return null;
}
function lexicalMatches(catalog, intent) {
  const term = normalize(intent.term);
  if (!term) return [];
  const exactTitle = catalog.filter(b => normalize(b.title) === term);
  if (intent.kind !== 'author' && exactTitle.length) return exactTitle.map(b => ({ ...b, matchType: 'title', explanation: `Title matches “${intent.term}”.` }));
  const exactAuthor = catalog.filter(b => normalize(b.authors) === term);
  if (intent.kind !== 'title' && exactAuthor.length) return exactAuthor.map(b => ({ ...b, matchType: 'author', explanation: `Author matches “${intent.term}”.` }));
  const fields = intent.kind === 'author' ? ['authors'] : intent.kind === 'title' ? ['title'] : ['title', 'authors'];
  return catalog.filter(b => fields.some(f => (` ${normalize(b[f])} `).includes(` ${term} `)))
    .map(b => ({ ...b, matchType: intent.kind === 'author' ? 'author' : 'metadata', explanation: `Title or author contains “${intent.term}”.` }));
}
function directListing(book, term) {
  const available = book.stock > 0;
  return { record_id: `listing-${book._id}`, title: book.title, authors: book.author,
    language: book.language || '', edition: book.edition || '',
    description: book.description, sourceName: 'Shelv', sourceUrl: '', matchType: 'metadata',
    explanation: `Listing title or author matches “${term}”.`,
    availability: available ? 'available' : 'unavailable',
    availabilityLabel: available ? 'Available on Shelv' : 'Currently unavailable',
    listings: available ? [{ id: String(book._id), price: book.price, condition: book.condition, seller: book.seller.name }] : [] };
}
function createUnifiedSearch({ vibe = createVibeSearch(), catalog = loadCatalog,
  findLocal = async intent => {
    if (!intent.term.trim()) return [];
    const regex = { $regex: escapeRegex(intent.term), $options: 'i' };
    const fields = intent.kind === 'author' ? ['author'] : intent.kind === 'title' ? ['title'] : ['title', 'author'];
    return Book.find({ listingType: 'Sale', status: 'active', $or: fields.map(f => ({ [f]: regex })) })
      .select('title author description isbn language edition stock price condition listingType status seller')
      .sort({ _id: 1 }).limit(100).populate('seller', 'name role sellerStatus').lean();
  } } = {}) {
  return { async search(query, limit = 12, condition = '') {
    const intent = intentFor(query);
    const books = await catalog();
    let lexical = lexicalMatches(books, intent);
    const locals = (await findLocal(intent)).filter(b => eligibleSeller(b.seller) && b.status === 'active' && b.listingType === 'Sale');
    const term = normalize(intent.term);
    const exactLocals = locals.filter(b => normalize(b.title) === term || normalize(b.author) === term);
    const isExactTitle = intent.kind !== 'author' && (books.some(b => normalize(b.title) === term)
      || exactLocals.some(b => normalize(b.title) === term));
    if (isExactTitle) lexical = lexical.filter(b => normalize(b.title) === term);
    const ask = clarification(query, intent, lexical.some(b => b.matchType === 'title' || b.matchType === 'author') || exactLocals.length > 0);
    if (ask) return { query, items: [], clarification: ask, availableCount: 0, unavailableCount: 0 };
    let items, indexVersion, notice;
    const metadataOnly = intent.kind !== 'auto' || isExactTitle
      || lexical.some(b => b.matchType === 'author') || exactLocals.some(b => normalize(b.author) === term);
    async function metadataResults() {
      // Explicit metadata requests never substitute unrelated semantic neighbors.
      const ranked = lexical.slice(0, 100);
      const results = await vibe.availability(ranked);
      const listingIds = new Set(results.flatMap(b => b.listings.map(l => l.id)));
      const direct = (isExactTitle ? locals.filter(b => normalize(b.title) === term) : locals)
        .filter(b => !listingIds.has(String(b._id))).map(b => directListing(b, intent.term));
      return [...results, ...direct];
    }
    if (metadataOnly) items = await metadataResults();
    else {
      const metadata = await metadataResults();
      try {
        const result = await vibe.search(query, limit);
        if (books.inputSha256 && result.catalogHash !== books.inputSha256) {
          throw new HttpError(503, 'Topic and mood search is updating its catalog. Please try again shortly.');
        }
        indexVersion = result.indexVersion;
        const ids = new Set(metadata.map(b => b.record_id));
        const semantic = result.items.filter(b => !ids.has(b.record_id)).map(b => ({ ...b, matchType: 'semantic',
          explanation: `Related by meaning. Description: “${String(b.description || '').slice(0, 180)}${(b.description || '').length > 180 ? '…' : ''}”` }));
        items = [...metadata, ...semantic];
      } catch (error) {
        if (error.status !== 503 || !metadata.length) throw error;
        items = metadata;
        notice = 'Showing title and author matches only. Topic and mood search is temporarily unavailable.';
      }
    }
    if (condition) items = items.map(b => {
      const offers = b.listings.filter(l => l.condition === condition);
      return { ...b, listings: offers, availability: offers.length ? 'available' : 'unavailable',
        availabilityLabel: offers.length ? 'Available on Shelv' : b.listings.length ? `Currently unavailable in ${condition.toLowerCase()} condition` : b.availabilityLabel };
    });
    const ordered = [...items.filter(b => b.availability === 'available'), ...items.filter(b => b.availability !== 'available')].slice(0, limit);
    return { query, indexVersion, notice, items: ordered, clarification: null,
      availableCount: ordered.filter(b => b.availability === 'available').length,
      unavailableCount: ordered.filter(b => b.availability !== 'available').length };
  } };
}
module.exports = { createUnifiedSearch, intentFor, lexicalMatches, clarification };
