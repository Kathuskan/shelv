const baseline = require('../data/recommendations/lesson-01.json');
const content = require('../data/recommendations/lesson-03.json');
const profile = require('../data/recommendations/lesson-04.json');
const metadata = require('../data/recommendations/search-metadata.json');

// Reuse only book records, never the fixtures' reader histories or events.
const books = [...baseline.listings, ...content.additionalListings, ...profile.additionalListings]
  .map(book => ({ ...book, ...metadata.books[book._id] }));
const normalize = value => String(value || '').normalize('NFKC').toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');

function searchBooks(listings, input) {
  const query = normalize(input);
  if (!query) return { message: 'Enter a title, author, or category.', results: [] };
  // A small, explicit phrase rule for this baseline, not an AI intent classifier.
  const term = query.replace(/^(?:(?:i need|i want|show me|find me|find)\s+)?(?:a\s+)?books?\s+(?:related to|about|by)\s+/, '')
    .replace(/^(?:i need|i want|show me|find me|find)\s+/, '');
  if (!term) return { message: 'Enter a title, author, or category.', results: [] };
  const visible = listings.filter(book => book.status === 'active' && book.listingType === 'Sale');
  // Preserve a specific title request, even when that title has no stock.
  const exact = visible.filter(book => normalize(book.title) === term);
  const candidates = exact.length ? exact : visible;
  const tokens = term.split(' ');
  const results = candidates.map(book => {
    const fields = ['title', 'author', 'category'];
    const matchedFields = fields.filter(field => {
      const words = normalize(book[field]).split(' ');
      return tokens.every(token => words.includes(token));
    });
    // Match meaningful words across description and tags. This remains lexical:
    // every non-filler word must be present; no synonyms or meanings are inferred.
    const filler = new Set(['a', 'an', 'the', 'i', 'need', 'want', 'book', 'books', 'story', 'stories', 'about', 'related', 'to', 'with', 'and', 'please']);
    const descriptiveTokens = tokens.filter(token => !filler.has(token));
    const descriptiveFields = {
      description: book.description || '',
      themes: (book.themes || []).join(', '),
      moods: (book.moods || []).join(', '),
      readingLevel: book.readingLevel || '',
    };
    const evidence = descriptiveTokens.map(token => {
      const entry = Object.entries(descriptiveFields).find(([, value]) => normalize(value).split(' ').includes(token));
      return entry ? { word: token, field: entry[0], value: entry[1] } : null;
    });
    const descriptiveMatch = evidence.length > 0 && evidence.every(Boolean);
    if (!matchedFields.length && !descriptiveMatch) return null;
    const isExact = normalize(book.title) === term;
    const score = isExact ? 100 : matchedFields.includes('title') ? 30 : matchedFields.includes('author') ? 20 : matchedFields.length ? 10 : 5;
    const availability = Number.isFinite(book.stock) && book.stock > 0 ? 'Available'
      : book.stock === 0 ? 'Currently unavailable' : 'Availability unknown';
    return {
      listingId: book._id, title: book.title, author: book.author, language: book.language,
      availability, stock: book.stock, score,
      reason: isExact ? 'Exact title match' : matchedFields.length
        ? matchedFields.map(field => `Matches ${field}: ${book[field]}`).join('; ')
        : [...new Map(evidence.map(item => [item.field, `Matches ${item.field}: ${item.value}`])).values()].join('; '),
    };
  }).filter(Boolean);
  const availabilityRank = { Available: 0, 'Currently unavailable': 1, 'Availability unknown': 2 };
  results.sort((a, b) => availabilityRank[a.availability] - availabilityRank[b.availability]
    || b.score - a.score || a.listingId.localeCompare(b.listingId));
  return {
    message: results.length ? `${results.length} matching listing(s).`
      : `No match for "${input}" in this sample catalog. Try a title, author, category, theme, or mood; meaning search is not enabled yet.`,
    results,
  };
}

if (require.main === module) {
  console.log(`Search experiment: ${books.length} fictional listings; no reading history or database connection.`);
  console.log('Word matching only. Explanations use existing fields; no semantic model is connected.');
  console.log('Story descriptions, themes, and moods are invented teaching content for these fictional books.');
  const queries = process.argv.slice(2).length ? [process.argv.slice(2).join(' ')] : [
    'I need The Lantern Library', 'I need The Last Tea Shop', 'I need Roots',
    'I need a book related to fantasy', 'books by Mira Sen', 'books related to gen',
    'a comforting story about friendship', 'books about scientific discovery',
  ];
  for (const query of queries) {
    const result = searchBooks(books, query);
    console.log(`\nSearch: ${query}\n${result.message}`);
    if (result.results.length) console.table(result.results.map(({ title, language, availability, reason }) => ({ title, language, availability, reason })));
  }
}

module.exports = { searchBooks, books };
