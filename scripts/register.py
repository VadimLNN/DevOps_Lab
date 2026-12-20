#!/usr/bin/env python3
"""Register an existing owner solution or lab without marking it completed."""
import argparse
import json
import re
import sys
from common import ROOT, atomic_write, read_json

def register(task_id, filename, group='solutions'):
    path=(ROOT/filename).resolve()
    if not path.is_relative_to(ROOT) or not path.is_file() or path.suffix!='.md':raise ValueError('Укажите существующий README.md внутри репозитория')
    relative=path.relative_to(ROOT).as_posix()
    if not re.fullmatch(rf'{group}/[a-z0-9-]+/[a-z0-9-]+/README\.md',relative):raise ValueError(f'Ожидается {group}/<topic>/<id>/README.md')
    topic_id=relative.split('/')[1]
    tasks=read_json(ROOT/f'content/{topic_id}/tasks.json')['tasks']
    if task_id not in {task['id'] for task in tasks}:raise ValueError('Задание не принадлежит указанной технологии')
    if group=='solutions' and relative.split('/')[2]!=task_id:raise ValueError('Каталог решения должен совпадать с task-id')
    registry=read_json(ROOT/'content/solutions.json')
    item={'taskId':task_id,'path':relative}
    if item not in registry[group]:registry[group].append(item)
    registry[group].sort(key=lambda row:(row['taskId'],row['path']))
    atomic_write(ROOT/'content/solutions.json',json.dumps(registry,ensure_ascii=False,indent=2)+'\n')
    return item

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('task_id');parser.add_argument('file');parser.add_argument('--lab',action='store_true');args=parser.parse_args()
    try:print(register(args.task_id,args.file,'labs' if args.lab else 'solutions'))
    except (ValueError,OSError,KeyError) as exc:print(exc,file=sys.stderr);sys.exit(1)
