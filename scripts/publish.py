#!/usr/bin/env python3
import argparse
import html
import json
import sys
from datetime import date, timedelta
from common import ROOT, read_json, public_validate, atomic_write

START='<!-- PROGRESS:START -->';END='<!-- PROGRESS:END -->'

def calendar_svg(data):
    end=date.fromisoformat(data['asOfDate']);start=end-timedelta(days=364);start-=timedelta(days=start.weekday())
    counts={d['date']:d['count'] for d in data['activity']};colors=['#21262d','#0e4429','#006d32','#26a641','#39d353']
    cells=[]
    for i in range((end-start).days+1):
        day=(start+timedelta(days=i)).isoformat();count=counts.get(day,0);level=0 if not count else 1 if count<=2 else 2 if count<=4 else 3 if count<=7 else 4
        cells.append(f'<rect x="{i//7*14}" y="{i%7*14}" width="11" height="11" rx="2" fill="{colors[level]}"><title>{day}: {count}</title></rect>')
    return '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Учебная активность" viewBox="0 0 756 98">'+''.join(cells)+'</svg>\n'

def readme_section(data):
    s=data['stats'];lines=[f'Обновлено: {data["publishedAt"]}',f'Выполнено: **{s["completed"]}/{s["total"]} ({s["percentage"]}%)**. Активных дней: {s["activeDays"]}. Серия: {s["currentStreak"]}, рекорд: {s["longestStreak"]}.','![Активность](progress/activity.svg)','| Технология | Выполнено | Освоение |','|---|---:|---|']
    lines.extend(f'| {t["id"]} | {t["completed"]}/{t["total"]} | {t["level"]} |' for t in data['technologies'])
    lines+=['','Достижения: '+(', '.join(a['id'] for a in data['achievements']) or 'пока нет'),'', 'Решения:']
    lines.extend(f'- [{s["taskId"]}]({s["path"]})' for s in data['solutions'])
    if not data['solutions']:lines.append('Пока нет опубликованных решений.')
    return '\n'.join(lines)

def publish(source,root=ROOT):
    data=public_validate(read_json(source),root)
    readme=root/'README.md';text=readme.read_text()
    if text.count(START)!=1 or text.count(END)!=1 or text.index(START)>text.index(END):raise ValueError('README: exactly one ordered pair of PROGRESS markers required')
    before,tail=text.split(START);_,after=tail.split(END)
    outputs={root/'progress/public.json':json.dumps(data,ensure_ascii=False,indent=2)+'\n',root/'progress/activity.svg':calendar_svg(data),readme:before+START+'\n\n'+readme_section(data)+'\n\n'+END+after}
    previous={path:path.read_text() if path.exists() else None for path in outputs};written=[]
    try:
        for path,value in outputs.items():atomic_write(path,value);written.append(path)
    except OSError:
        for path in reversed(written):
            if previous[path] is None:path.unlink(missing_ok=True)
            else:atomic_write(path,previous[path])
        raise
    return data

if __name__=='__main__':
    parser=argparse.ArgumentParser(description='Validate public export and update snapshot, SVG and README. No git operations.');parser.add_argument('file',nargs='?',default='imports/public.json');args=parser.parse_args()
    try:publish(args.file);print('Публикация подготовлена. Проверьте git diff; commit и push выполняются вручную.')
    except (ValueError,OSError,KeyError,TypeError) as exc:print(f'{args.file}: {exc}',file=sys.stderr);sys.exit(1)
