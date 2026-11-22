// One-time backfill for old listings; new app writes calculate this field.
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const Book = require('../models/Book');
const { isbn13 } = require('../services/vibeSearch');

async function main() {
  if (!process.env.MONGO_URI) throw new Error('Set MONGO_URI.');
  await mongoose.connect(process.env.MONGO_URI);
  try {
    let examined = 0, updated = 0;
    for await (const book of Book.find().select('isbn isbnCanonical').lean().cursor()) {
      examined++;
      const canonical = isbn13(book.isbn) || '';
      if (book.isbnCanonical === canonical) continue;
      const result = await Book.updateOne({ _id: book._id, isbn: book.isbn }, { $set: { isbnCanonical: canonical } });
      updated += result.modifiedCount;
    }
    await Book.createIndexes();
    console.log(JSON.stringify({ examined, updated }));
  } finally { await mongoose.disconnect(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
