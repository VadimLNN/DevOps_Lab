#!/usr/bin/env python3
"""Validate authored content, references and publishable resources."""
import re
import sys
from html.parser import HTMLParser
from urllib.parse import unquote, urlsplit
from common import ROOT, read_json, public_validate

LEVELS = {'beginner','intermediate','advanced','expert','master'}
TYPES = {'practice','troubleshooting','project','interview','command'}
ID = re.compile(r'^[a-z0-9][a-z0-9-]*$')

def require(condition, message):
    if not condition:
        raise ValueError(message)

def local_link(path, link, root):
    if not link or link.startswith('#') or urlsplit(link).scheme or link.startswith('//'):
        return
    target = (path.parent / unquote(urlsplit(link).path)).resolve()
    require(target.is_relative_to(root.resolve()) and target.exists(), f'missing or unsafe local link: {link}')

class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links=[]
    def handle_starttag(self, tag, attrs):
        for key,value in attrs:
            if key in ('src','href') and value:
                self.links.append(value)

def validate(root=ROOT):
    errors=[]
    def run(path, action):
        try:
            action()
        except (ValueError, KeyError, TypeError, OSError) as exc:
            errors.append(f'{path}: {exc}')
    for path in (root/'content').rglob('*.json'):
        run(path, lambda p=path: read_json(p))
    manifest=read_json(root/'content/manifest.json')
    require(type(manifest['version']) is int and manifest['version']==1, 'manifest: unsupported version')
    topics=manifest['topics']; ids=[t['id'] for t in topics]
    require(len(ids)==len(set(ids)) and all(ID.fullmatch(i) for i in ids),'manifest: invalid or duplicate topic IDs')
    for topic in topics:
        require(isinstance(topic['title'],str) and isinstance(topic['icon'],str) and type(topic['target']) is int and topic['target']>=0 and type(topic.get('published',False)) is bool,'manifest: invalid topic fields')
    task_ids=set(); titles=set()
    def collection(topic,path):
        data=read_json(path)
        require(data['version']==1 and data['topic']==topic['id'],'wrong schema or topic')
        require(isinstance(data['tasks'],list),'tasks must be an array')
        for task in data['tasks']:
            name=task['id'];require(ID.fullmatch(name) and name not in task_ids,f'duplicate/invalid id {name}');task_ids.add(name)
            require(name.startswith(topic['id']+'-'),f'{name}: topic mismatch')
            require(isinstance(task['title'],str) and len(task['title'])>=8,f'{name}: title too short')
            require(task['title'].casefold() not in titles,f'{name}: duplicate title');titles.add(task['title'].casefold())
            require(task['difficulty'] in LEVELS and task['type'] in TYPES,f'{name}: difficulty/type')
            require(type(task['estimatedMinutes']) is int and task['estimatedMinutes']>0,f'{name}: duration')
            require(isinstance(task['description'],str) and len(task['description'])>=40,f'{name}: description')
            for key in ('tags','requirements','criteria','hints'):
                require(isinstance(task[key],list) and task[key] and all(isinstance(s,str) and s.strip() for s in task[key]),f'{name}: {key}')
            require(isinstance(task['solution'],list) and task['solution'],f'{name}: solution missing')
            for block in task['solution']:
                require(block['type'] in ('text','code') and isinstance(block['content'],str) and len(block['content'].strip())>=10,f'{name}: solution block')
                require(not re.search(r'\bTODO\b|lorem ipsum',block['content'],re.I),f'{name}: placeholder solution')
                if block['type']=='code':require(isinstance(block.get('language'),str),f'{name}: language')
            require(isinstance(task['resources'],list) and task['resources'],f'{name}: resources missing')
            for resource in task['resources']:
                require(isinstance(resource['title'],str),f'{name}: resource title')
                url=resource['url'];require(urlsplit(url).scheme in ('https','http',''),f'{name}: unsafe resource URL')
                local_link(path,url,root)
            require(len(task['criteria'])<=200,f'{name}: too many criteria')
            for key in ('initial','symptoms','verification','expected','cleanup','answers','keyPoints','followups'):
                if key in task:require(isinstance(task[key],list) and all(isinstance(v,str) and v.strip() for v in task[key]),f'{name}: invalid {key}')
            for key in ('logs','brokenConfig','fixedConfig'):
                if key in task:
                    require(isinstance(task[key],list) and task[key],f'{name}: invalid {key}')
                    for block in task[key]:require(block['type'] in ('text','code') and isinstance(block['content'],str) and block['content'].strip() and (block['type']!='code' or isinstance(block.get('language'),str)),f'{name}: invalid {key} block')
            if 'rootCause' in task:require(isinstance(task['rootCause'],str),f'{name}: rootCause')
            if 'comparison' in task:require(task['comparison'] in ('exact','self'),f'{name}: comparison')
            if 'category' in task:require(task['category'] in ('Junior','Junior+','Middle'),f'{name}: category')
            if 'questionType' in task:require(task['questionType'] in ('theory','practical','situational'),f'{name}: questionType')
            if task['type']=='command':require(task.get('answers') and all(isinstance(a,str) for a in task['answers']),f'{name}: command answers missing')
    for topic in topics:
        if topic.get('published'):
            path=root/f'content/{topic["id"]}/tasks.json';run(path,lambda t=topic,p=path:collection(t,p))
    def roadmap():
        data=read_json(root/'content/roadmap.json');require(data['version']==1,'roadmap version')
        graph={n['id']:n['requires'] for n in data['nodes']};require(len(graph)==len(data['nodes']) and set(graph)==set(ids),'roadmap topic mismatch')
        require(all(isinstance(n['group'],str) and isinstance(n['requires'],list) and len(set(n['requires']))==len(n['requires']) for n in data['nodes']),'roadmap: invalid nodes')
        done=set();active=set()
        def visit(node):
            require(node in graph,f'unknown dependency {node}');require(node not in active,f'cycle at {node}')
            if node in done:return
            active.add(node)
            for dep in graph[node]:visit(dep)
            active.remove(node);done.add(node)
        for node in graph:visit(node)
    run('content/roadmap.json',roadmap)
    def achievements():
        data=read_json(root/'content/achievements.json');require(data['version']==1,'version')
        seen=set();allowed={'completed','attempts','independent','streak','activeDays','currentStreak','daily','reviews','command','interview','mastered','technologies'}|{f'topic-{i}' for i in ids}|{f'difficulty-{i}' for i in LEVELS}|{'type-project','type-troubleshooting'}
        for item in data['achievements']:
            require(ID.fullmatch(item['id']) and item['id'] not in seen,'duplicate/invalid achievement');seen.add(item['id'])
            for key in ('title','description','icon','category'):require(isinstance(item[key],str) and item[key],key)
            condition=item['condition'];require(condition['metric'] in allowed and type(condition['target']) is int and condition['target']>0,'condition')
        require(len(seen)>=30,'at least 30 achievements required')
    run('content/achievements.json',achievements)
    def registry():
        data=read_json(root/'content/solutions.json');require(data['version']==1,'version')
        for group in ('solutions','labs'):
            for item in data[group]:
                require(item['taskId'] in task_ids,'unknown task')
                require(re.fullmatch(rf'{group}/[a-z0-9-]+/[a-z0-9-]+/README\.md',item['path']),'invalid registration path')
                require((root/item['path']).is_file(),'registered file missing')
    run('content/solutions.json',registry)
    def labs():
        data=read_json(root/'content/labs.json');require(data['version']==1 and isinstance(data['labs'],list),'invalid labs')
        seen=set()
        for lab in data['labs']:
            require(ID.fullmatch(lab['id']) and lab['id'] not in seen and lab['topicId'] in ids,'invalid/duplicate lab');seen.add(lab['id'])
            require(re.fullmatch(r'labs/[a-z0-9-]+/[a-z0-9-]+',lab['path']) and (root/lab['path']/'README.md').is_file(),'lab README missing or unsafe path')
            require(lab['path'].split('/')[1]==lab['topicId'] and isinstance(lab['title'],str) and isinstance(lab['description'],str),'invalid lab metadata')
    run('content/labs.json',labs)
    if (root/'progress/public.json').exists():run('progress/public.json',lambda:public_validate(read_json(root/'progress/public.json'),root))
    for path in [root/'index.html',*(root/'pages').glob('*.html')]:
        def html(p=path):
            parser=Links();parser.feed(p.read_text())
            for link in parser.links:local_link(p,link,root)
        run(path,html)
    for path in (root/'assets/js').rglob('*.js'):
        def imports(p=path):
            text=p.read_text()
            for link in re.findall(r'(?:from\s+|import\s*\(?\s*)[\'"]([^\'"]+)[\'"]',text):local_link(p,link,root)
        run(path,imports)
    for path in (root/'assets/css').glob('*.css'):
        def css(p=path):
            for link in re.findall(r'url\([\'\"]?([^\'\"\)]+)',p.read_text()):local_link(p,link,root)
        run(path,css)
    for folder in ('assets' ,'content','pages','labs','solutions'):
        for path in (root/folder).rglob('*'):
            if path.is_file() and (path.is_symlink() or path.name.startswith('.env') or path.suffix in ('.key','.pem') or path.name in ('id_rsa','id_ed25519') or 'private' in path.parts):errors.append(f'{path}: forbidden public file')
    return errors

if __name__=='__main__':
    try:
        errors=validate()
        if errors:print('\n'.join(errors),file=sys.stderr);sys.exit(1)
        print('Контент, ссылки и структура: OK')
    except (ValueError,KeyError,TypeError,OSError) as exc:
        print(f'content: {exc}',file=sys.stderr);sys.exit(1)
