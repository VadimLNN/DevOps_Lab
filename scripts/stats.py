#!/usr/bin/env python3
from collections import Counter
from common import ROOT, read_json

def stats():
    total=0;levels=Counter();types=Counter();target=0
    print('Технология | План | Реализовано | Осталось')
    for topic in read_json(ROOT/'content/manifest.json')['topics']:
        path=ROOT/f'content/{topic["id"]}/tasks.json';tasks=read_json(path)['tasks'] if topic.get('published') and path.exists() else []
        n=len(tasks);total+=n;target+=topic['target'];levels.update(t['difficulty'] for t in tasks);types.update(t['type'] for t in tasks)
        print(f'{topic["title"]} | {topic["target"]} | {n} | {max(0,topic["target"]-n)}')
    print(f'Всего | {target} | {total} | {target-total}')
    print('Сложности:',dict(levels));print('Типы:',dict(types))
if __name__=='__main__':stats()
