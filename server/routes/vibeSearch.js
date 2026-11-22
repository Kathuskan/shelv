const express = require('express');
const v = require('../lib/validation');
const auth = require('../middleware/authMiddleware');
const rateLimit = require('../lib/rateLimit');
const Book = require('../models/Book');
const { createVibeSearch, identityFingerprint, catalogFingerprint } = require('../services/vibeSearch');
const { createUnifiedSearch } = require('../services/unifiedSearch');

module.exports = function vibeRouter(service = createVibeSearch()) {
  const router = express.Router();
  const unified = createUnifiedSearch({ vibe: service });
  router.get('/search', rateLimit({ limit: 20 }), v.asyncRoute(async (req, res) => {
    const query = v.text(req.query.q, 'Search', 500);
    const limit = v.integer(req.query.limit ?? 12, 'Limit', 1, 30);
    const condition = req.query.condition || '';
    v.assert(['', 'New', 'Used'].includes(condition), 'Invalid condition.');
    res.set('Cache-Control', 'no-store');
    res.json(await unified.search(query, limit, condition));
  }));
  router.get('/vibe-search', rateLimit({ limit: 20 }), v.asyncRoute(async (req, res) => {
    const query = v.text(req.query.q, 'Search', 500);
    const limit = v.integer(req.query.limit ?? 12, 'Limit', 1, 30);
    res.set('Cache-Control', 'no-store');
    res.json(await service.search(query, limit));
  }));
  const admin = (req, res, next) => req.user.role === 'admin' ? next()
    : res.status(403).json({ message: 'Administrator access required.' });
  const recordId = value => {
    v.assert(typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value), 'Invalid catalog record ID.');
    return value;
  };
  router.get('/vibe-catalog/:recordId', auth, admin, v.asyncRoute(async (req, res) => {
    res.json(await service.catalog(recordId(req.params.recordId)));
  }));
  router.put('/admin/books/:id/catalog-match', auth, admin, v.asyncRoute(async (req, res) => {
    const id = v.id(req.params.id), identity = recordId(req.body.recordId);
    v.assert(req.body.confirmed === true, 'Confirm that title, author, language and edition identify the same book.');
    const catalog = await service.catalog(identity); // Only known catalog IDs may be linked.
    const existing = await Book.findById(id);
    v.assert(existing, 'Listing not found.', 404);
    const fingerprint = identityFingerprint(existing);
    const ids = existing.catalogMatchFingerprint === fingerprint ? existing.catalogRecordIds : [];
    const book = await Book.findOneAndUpdate({ _id: id, __v: existing.__v },
      { $set: { catalogRecordIds: [...new Set([...ids, identity])], catalogMatchFingerprint: fingerprint,
        [`catalogMatchEvidence.${identity}`]: catalogFingerprint(catalog) }, $inc: { __v: 1 } }, { new: true });
    v.assert(book, 'Listing changed during review. Review it again.', 409);
    res.json({ id: book.id, catalogRecordIds: book.catalogRecordIds });
  }));
  router.delete('/admin/books/:id/catalog-match/:recordId', auth, admin, v.asyncRoute(async (req, res) => {
    const book = await Book.findOneAndUpdate({ _id: v.id(req.params.id) },
      { $pull: { catalogRecordIds: recordId(req.params.recordId) },
        $unset: { [`catalogMatchEvidence.${req.params.recordId}`]: 1 }, $inc: { __v: 1 } }, { new: true });
    v.assert(book, 'Listing not found.', 404);
    res.json({ id: book.id, catalogRecordIds: book.catalogRecordIds });
  }));
  return router;
};
