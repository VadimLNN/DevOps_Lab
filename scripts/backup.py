#!/usr/bin/env python3
"""Validate and archive an explicitly exported private JSON, never browser profiles."""
import argparse
import json
import math
import re
import sys
from datetime import datetime
from common import ROOT, read_json, atomic_write

KEYS={'devops-lab:progress','devops-lab:daily','devops-lab:personal','devops-lab:theme'}

def valid_id(value):
    return isinstance(value,str) and re.fullmatch(r'[a-z0-9][a-z0-9-]*',value) and value not in ('constructor','prototype')

def timestamp(value):
    return isinstance(value,str) and 'T' in value and datetime.fromisoformat(value)

def require(condition,message):
    if not condition:raise ValueError(message)

def fields(value,keys):
    return isinstance(value,dict) and set(value)==set(keys.split())

def validate_backup(data):
    require(fields(data,'kind version exportedAt data') and data['kind']=='devops-lab-backup' and type(data['version']) is int and data['version']==1,'Expected private browser backup, not public export')
    require(timestamp(data['exportedAt']) and isinstance(data['data'],dict) and set(data['data'])==KEYS,'Invalid backup fields or timestamp')
    values=data['data'];progress=values['devops-lab:progress'];daily=values['devops-lab:daily'];personal=values['devops-lab:personal']
    require(values['devops-lab:theme'] in ('dark','light'),'Invalid theme')
    for value,shape in [(progress,'version tasks'),(daily,'version days'),(personal,'version bookmarks notes training exams activeExam achievements settings')]:
        require(fields(value,shape) and type(value['version']) is int and value['version']==1,'Invalid stored schema')
    require(isinstance(progress['tasks'],dict),'Invalid tasks')
    for task_id,task in progress['tasks'].items():
        require(valid_id(task_id) and fields(task,'status criteria hintsUsed solutionUsed startedAt completedAt attempts'),'Invalid task progress')
        require(task['status'] in ('not_started','in_progress','completed') and isinstance(task['criteria'],list) and all(v is None or type(v) is bool for v in task['criteria']),'Invalid task status or criteria')
        require(type(task['hintsUsed']) is bool and type(task['solutionUsed']) is bool and isinstance(task['attempts'],list),'Invalid attempts')
        require(all(v is None or timestamp(v) for v in (task['startedAt'],task['completedAt'])),'Invalid progress timestamps')
        require(task['status']!='completed' or task['attempts'],'Missing completed attempt')
        for attempt in task['attempts']:
            require(fields(attempt,'completedAt rating hintsUsed solutionUsed') and timestamp(attempt['completedAt']) and type(attempt['rating']) is int and 1<=attempt['rating']<=5 and type(attempt['hintsUsed']) is bool and type(attempt['solutionUsed']) is bool,'Invalid attempt')
    require(isinstance(daily['days'],dict),'Invalid daily history')
    for key,day in daily['days'].items():
        require(re.fullmatch(r'\d{4}-\d{2}-\d{2}',key) and datetime.fromisoformat(key) and fields(day,'date createdAt target items') and day['date']==key and timestamp(day['createdAt']),'Invalid daily date')
        require(type(day['target']) is int and 1<=day['target']<=100 and isinstance(day['items'],list) and len(day['items'])<=day['target'],'Invalid daily target')
        require(all(fields(i,'taskId topicId category') and valid_id(i['taskId']) and valid_id(i['topicId']) and i['category'] in ('new','review','challenge') for i in day['items']),'Invalid daily items')
        require(len({i['taskId'] for i in day['items']})==len(day['items']),'Duplicate daily items')
    require(isinstance(personal['bookmarks'],list) and all(valid_id(i) for i in personal['bookmarks']) and len(set(personal['bookmarks']))==len(personal['bookmarks']),'Invalid bookmarks')
    require(isinstance(personal['notes'],dict) and all(valid_id(i) and isinstance(v,str) and len(v)<=100000 for i,v in personal['notes'].items()),'Invalid notes')
    require(isinstance(personal['achievements'],dict) and all(valid_id(i) and timestamp(v) for i,v in personal['achievements'].items()),'Invalid achievements')
    settings=personal['settings']
    require(fields(settings,'dailyTarget shares topics difficulties showReview reviewFuture'),'Invalid settings fields')
    require(type(settings['dailyTarget']) is int and 1<=settings['dailyTarget']<=100,'Invalid daily target')
    shares=settings['shares'];require(isinstance(shares,list) and len(shares)==3 and all(type(n) is int and 0<=n<=100 for n in shares) and sum(shares)==100,'Invalid shares')
    require(isinstance(settings['topics'],list) and all(valid_id(i) for i in settings['topics']) and isinstance(settings['difficulties'],list) and all(i in ('beginner','intermediate','advanced','expert','master') for i in settings['difficulties']),'Invalid preferences')
    require(type(settings['showReview']) is bool and type(settings['reviewFuture']) is bool,'Invalid display options')
    require(isinstance(personal['training'],list) and isinstance(personal['exams'],list),'Invalid training history')
    for event in personal['training']:
        require(fields(event,'taskId type at rating') and valid_id(event['taskId']) and event['type'] in ('command','interview') and timestamp(event['at']) and type(event['rating']) is int and 1<=event['rating']<=5,'Invalid training event')
    require(personal['activeExam'] is None or isinstance(personal['activeExam'],dict),'Invalid active exam')
    exams=personal['exams']+([personal['activeExam']] if personal['activeExam'] is not None else [])
    for exam in exams:
        require(fields(exam,'ids startedAt endsAt answers flagged ratings finishedAt'),'Invalid exam fields')
        ids=exam['ids'];require(isinstance(ids,list) and 1<=len(ids)<=100 and all(valid_id(i) for i in ids) and len(set(ids))==len(ids),'Invalid exam tasks')
        require(timestamp(exam['startedAt']) and type(exam['endsAt']) in (int,float) and math.isfinite(exam['endsAt']) and exam['endsAt']>datetime.fromisoformat(exam['startedAt']).timestamp()*1000,'Invalid exam timer')
        require(exam['finishedAt'] is None or timestamp(exam['finishedAt']) and datetime.fromisoformat(exam['finishedAt'])>=datetime.fromisoformat(exam['startedAt']),'Invalid finish timestamp')
        require(isinstance(exam['answers'],dict) and all(i in ids and isinstance(v,str) and len(v)<=100000 for i,v in exam['answers'].items()),'Invalid answers')
        require(isinstance(exam['flagged'],list) and all(i in ids for i in exam['flagged']),'Invalid flagged tasks')
        require(isinstance(exam['ratings'],dict) and all(i in ids and type(v) is int and 1<=v<=5 for i,v in exam['ratings'].items()),'Invalid exam rating')
    require(all(exam['finishedAt'] for exam in personal['exams']) and len({exam['startedAt'] for exam in personal['exams']})==len(personal['exams']),'Invalid archived exams')
    return data

def backup(path,root=ROOT):
    data=validate_backup(read_json(path));stamp=datetime.fromisoformat(data['exportedAt'])
    output=root/'backups'/f'backup-{stamp.strftime("%Y%m%dT%H%M%S%f")}.json'
    encoded=json.dumps(data,ensure_ascii=False,indent=2)+'\n'
    if output.exists() and output.read_text()!=encoded:raise ValueError('Backup timestamp already exists with different data')
    atomic_write(output,encoded);output.chmod(0o600);return output

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('file',nargs='?',default='imports/devops-lab-backup.json');args=parser.parse_args()
    try:print(f'Приватная копия сохранена: {backup(args.file)}')
    except (ValueError,OSError,KeyError,TypeError) as exc:print(f'{args.file}: {exc}',file=sys.stderr);sys.exit(1)
