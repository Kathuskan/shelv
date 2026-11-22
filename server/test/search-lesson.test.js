const { test } = require('node:test');
const assert = require('node:assert/strict');
const { searchBooks, books } = require('../scripts/search-lesson');

test('specific unavailable titles are retained without unrelated substitutes', () => {
  const { results } = searchBooks(books, 'I need The Last Tea Shop');
  assert.equal(results.length, 1);
  assert.equal(results[0].availability, 'Currently unavailable');
  assert.equal(results[0].reason, 'Exact title match');
});

test('category search puts relevant available books before unavailable books', () => {
  const { results } = searchBooks(books, 'I need a book related to fantasy');
  assert.equal(results.length, 5);
  assert.equal(results.at(-1).title, 'The Hidden Kingdom');
  assert.ok(results.slice(0, -1).every(book => book.availability === 'Available'));
  assert.ok(results.every(book => book.reason === 'Matches category: Fantasy'));
});

test('missing and ambiguous terms do not manufacture books or meanings', () => {
  for (const query of ['I need Roots', 'books related to gen', 'comforting genetics']) {
    assert.equal(searchBooks(books, query).results.length, 0);
  }
  assert.match(searchBooks(books, 'Roots').message, /No match/);
});

test('descriptive requests match stored moods and themes and preserve unavailable matches', () => {
  const { results } = searchBooks(books, 'a comforting story about friendship');
  assert.deepEqual(results.map(book => book.title), ['The Lantern Library', 'The Last Tea Shop']);
  assert.equal(results[1].availability, 'Currently unavailable');
  assert.ok(results.every(book => book.reason.includes('comforting') && book.reason.includes('friendship')));
  assert.equal(searchBooks(books, 'books about scientific discovery').results[0].title, 'Signals from Europa');
});

test('all existing records have explicitly authored descriptive metadata', () => {
  assert.equal(books.length, 11);
  for (const book of books) {
    assert.ok(book.description.length > 50);
    assert.ok(book.themes.length && book.moods.length && book.readingLevel);
  }
  assert.equal(searchBooks(books, 'a story about').results.length, 0);
});

test('search handles authors, empty input, hidden listings and unknown stock', () => {
  assert.equal(searchBooks(books, 'books by Mira Sen').results.length, 4);
  assert.equal(searchBooks(books, '   ').results.length, 0);
  assert.equal(searchBooks(books.map(book => ({ ...book, status: 'archived' })), 'fantasy').results.length, 0);
  const result = searchBooks([{ ...books[0], stock: undefined }], 'The Lantern Library');
  assert.equal(result.results[0].availability, 'Availability unknown');
});
