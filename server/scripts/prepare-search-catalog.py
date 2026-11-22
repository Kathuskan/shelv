"""Export the full catalog's searchable metadata for Shelv's unified search.

Embeddings remain in the ML service. This file keeps exact title/author lookup
available independently, including books without usable descriptions.
"""
import argparse
import csv
import hashlib
import json
import os
import tempfile
from pathlib import Path
p = argparse.ArgumentParser(description=__doc__)
p.add_argument('--input', type=Path, required=True)
p.add_argument('--output', type=Path, required=True)
a = p.parse_args()
with a.input.open(encoding='utf-8-sig', newline='') as f:
    rows = list(csv.DictReader(f))
fields = ('record_id', 'title', 'authors', 'description', 'isbn10', 'isbn13', 'language', 'edition', 'sourceName', 'sourceUrl')
if not rows or any(not r.get('record_id') or not r.get('title') for r in rows):
    raise ValueError('Every record needs a persistent ID and title.')
if len({r['record_id'] for r in rows}) != len(rows):
    raise ValueError('Duplicate catalog ID.')
data = {'schemaVersion': 1, 'inputSha256': hashlib.sha256(a.input.read_bytes()).hexdigest(),
        'books': [{k: r.get(k, '') for k in fields} for r in rows]}
a.output.parent.mkdir(parents=True, exist_ok=True)
with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', dir=a.output.parent, delete=False) as f:
    json.dump(data, f, ensure_ascii=False)
    temp = f.name
os.replace(temp, a.output)
print(f'Published {len(rows)} catalog records to {a.output}')
