"""Shared standard-library validation and atomic output."""
import json
import math
import os
import re
import tempfile
from datetime import date, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

def read_json(path):
    def pairs(items):
        result = {}
        for key, value in items:
            if key in result:
                raise ValueError(f'duplicate key: {key}')
            result[key] = value
        return result
    return json.loads(Path(path).read_text(encoding='utf-8'), object_pairs_hook=pairs,
                      parse_constant=lambda value: (_ for _ in ()).throw(ValueError(value)))

def check(value, schema, path='$'):
    kind = schema['type']
    if kind == 'object':
        if not isinstance(value, dict) or set(value) != set(schema['properties']):
            raise ValueError(f'{path}: wrong fields; only {list(schema["properties"])} allowed')
        for key, sub in schema['properties'].items():
            check(value[key], sub, f'{path}.{key}')
    elif kind == 'array':
        if not isinstance(value, list):
            raise ValueError(f'{path}: expected array')
        for i, item in enumerate(value):
            check(item, schema['items'], f'{path}[{i}]')
    elif kind in ('integer', 'number'):
        if type(value) not in ((int,) if kind == 'integer' else (int, float)) or not math.isfinite(value) or not schema.get('minimum', 0) <= value <= schema.get('maximum', 2**53-1):
            raise ValueError(f'{path}: invalid number')
    elif kind == 'string':
        if not isinstance(value, str) or len(value) > schema.get('maxLength', 500) or ('pattern' in schema and not re.search(schema['pattern'], value)):
            raise ValueError(f'{path}: invalid string')
    if 'enum' in schema and value not in schema['enum']:
        raise ValueError(f'{path}: not in enum')

def public_validate(data, root=ROOT):
    check(data, read_json(root / 'content/public-schema.json'))
    datetime.fromisoformat(data['publishedAt'])
    stats = data['stats']
    for key in ('activity', 'technologies', 'achievements'):
        field = 'date' if key == 'activity' else 'id'
        if len({v[field] for v in data[key]}) != len(data[key]):
            raise ValueError(f'{key}: duplicate entries')
    published = datetime.fromisoformat(data['publishedAt']).date()
    today = date.fromisoformat(data['asOfDate'])
    if abs((today-published).days)>1:
        raise ValueError('asOfDate: inconsistent with publication time')
    for day in data['activity']:
        if date.fromisoformat(day['date']) > today or day['count'] < 1:
            raise ValueError('activity: future date or invalid count')
    if stats['attempts'] != sum(d['count'] for d in data['activity']) or stats['activeDays'] != len(data['activity']):
        raise ValueError('stats: activity totals mismatch')
    if not stats['completed'] <= stats['attempts'] or stats['completed'] > stats['total']:
        raise ValueError('stats: impossible completion counts')
    def percentage(completed,total):
        return math.floor(completed/total*100+0.5) if total else 0
    if stats['percentage'] != percentage(stats['completed'],stats['total']) or stats['level'] != stats['xp']//200+1:
        raise ValueError('stats: inconsistent percentage or XP level')
    days = {date.fromisoformat(day['date']) for day in data['activity']}
    current = 0
    cursor = today if today in days else date.fromordinal(today.toordinal()-1)
    while cursor in days:
        current += 1
        cursor = date.fromordinal(cursor.toordinal()-1)
    longest = run = 0
    previous = None
    for day in sorted(days):
        run = run+1 if previous and (day-previous).days == 1 else 1
        longest = max(longest,run)
        previous = day
    if current != stats['currentStreak'] or longest != stats['longestStreak']:
        raise ValueError('stats: inconsistent streaks')
    topics = {t['id'] for t in read_json(root / 'content/manifest.json')['topics']}
    awards = {a['id'] for a in read_json(root / 'content/achievements.json')['achievements']}
    for topic in data['technologies']:
        if topic['id'] not in topics or topic['completed'] > topic['total'] or topic['overdue'] > topic['completed'] or topic['percentage'] != percentage(topic['completed'],topic['total']):
            raise ValueError('technologies: invalid topic or counts')
    if sum(t['completed'] for t in data['technologies']) != stats['completed'] or sum(t['total'] for t in data['technologies']) != stats['total']:
        raise ValueError('technologies: totals mismatch')
    for award in data['achievements']:
        if award['id'] not in awards or datetime.fromisoformat(award['earnedAt']) > datetime.fromisoformat(data['publishedAt']):
            raise ValueError('achievements: unknown achievement or future date')
    registry = read_json(root / 'content/solutions.json')
    for group in ('solutions', 'labs'):
        if len({(i['taskId'],i['path']) for i in data[group]}) != len(data[group]):
            raise ValueError(f'{group}: duplicate references')
        for item in data[group]:
            if item not in registry[group] or not (root / item['path']).is_file():
                raise ValueError(f'{group}: unregistered or missing file {item}')
    return data

def atomic_write(path, text):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, name = tempfile.mkstemp(prefix='.devops-', suffix='.tmp', dir=path.parent)
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as stream:
            stream.write(text)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(name, path)
    finally:
        if os.path.exists(name):
            os.unlink(name)
