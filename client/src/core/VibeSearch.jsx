import { Link } from 'react-router-dom';
import { money } from './api';

function sourceLink(value) {
  try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) ? url.href : null; }
  catch { return null; }
}
function Result({ book }) {
  const source = sourceLink(book.sourceUrl);
  return <article className="vibe-result">
    <span className="badge">{book.availabilityLabel || (book.listings.length ? 'Available on Shelv' : 'Not listed on Shelv')}</span>
    <h4>{book.title}</h4>
    {(book.language || book.edition) && <p className="muted">{[book.language, book.edition].filter(Boolean).join(' · ')}</p>}
    <p>{book.explanation}</p>
    {book.availabilityNote && <p className="muted">{book.availabilityNote}</p>}
    {book.listings.length > 0 && <ul>{book.listings.map(listing => <li key={listing.id}>
      <Link to={`/book/${listing.id}`}>View listing — {money(listing.price * 100)}</Link>
      {' · '}{listing.condition}{' · '}{listing.seller}
    </li>)}</ul>}
    {source && <a href={source} target="_blank" rel="noreferrer">Book details at {book.sourceName || 'the source'}</a>}
  </article>;
}
export default function SearchResults({ data, onClarify }) {
  if (!data) return null;
  if (data.clarification) return <div className="notice" role="status">
    <h3>A little more detail?</h3><p>{data.clarification.question}</p>
    <div className="recommendation-buttons">{data.clarification.suggestions.map(text =>
      <button key={text} type="button" onClick={() => onClarify(text)}>{text}</button>)}</div>
    <p>You can also edit your search above.</p>
  </div>;
  const available = data.items.filter(book => book.availability === 'available');
  const unavailable = data.items.filter(book => book.availability !== 'available');
  return <div aria-live="polite">
    {data.notice && <p role="status">{data.notice}</p>}
    {data.items.some(book => book.matchType === 'semantic') && <p className="muted">These suggestions are based on book descriptions. Check the excerpts to see whether they suit your reading preferences.</p>}
    <h3>Available on Shelv ({available.length})</h3>
    {!available.length && <p>No verified in-stock listings were found among these matches.</p>}
    <div className="vibe-grid">{available.map(book => <Result key={book.record_id} book={book} />)}</div>
    {unavailable.length > 0 && <>
      <h3>Other matching books ({unavailable.length})</h3>
      <div className="vibe-grid">{unavailable.map(book => <Result key={book.record_id} book={book} />)}</div>
    </>}
    {!data.items.length && <p>No matching books found. Check the title or author, or describe a topic you would like to read about.</p>}
  </div>;
}
