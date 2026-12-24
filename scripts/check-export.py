"""Verify static routes, links, anchors and local assets after npm run build."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
import json, sys
root=Path(__file__).resolve().parents[1]
out=root/'out'
manifest=json.loads((root/'docs/route-manifest.json').read_text())
class Parser(HTMLParser):
    def __init__(self):
        super().__init__(); self.ids=set(); self.refs=[]; self.h1=0
    def handle_starttag(self, tag, attrs):
        attrs=dict(attrs)
        if attrs.get('id'): self.ids.add(attrs['id'])
        if tag=='h1': self.h1+=1
        for attr in ('href','src','poster'):
            if attrs.get(attr): self.refs.append((tag,attr,attrs[attr]))
def target(path):
    p=out / unquote(path).lstrip('/')
    return p/'index.html' if p.is_dir() else p
pages={}; errors=[]; links=assets=anchors=0
for r in manifest['all']:
    path=r['path']
    p=target(path)
    if not p.exists(): errors.append(f'Missing route {path}'); continue
    parser=Parser(); parser.feed(p.read_text()); pages[path]=parser
    if parser.h1!=1: errors.append(f'{path}: expected 1 h1, got {parser.h1}')
for path, parser in pages.items():
    for tag,attr,val in parser.refs:
        u=urlsplit(val)
        if u.scheme or u.netloc or val.startswith('data:'): continue
        if u.path and not u.path.startswith('/'): continue
        if u.path:
            q=target(u.path)
            if not q.exists(): errors.append(f'{path}: broken {tag} {val}')
            if tag=='a': links+=1
            else: assets+=1
        if u.fragment and tag=='a':
            anchors+=1
            other=pages.get(u.path.rstrip('/') or '/') if u.path else parser
            if other and unquote(u.fragment) not in other.ids: errors.append(f'{path}: missing anchor {val}')
print(f"Reference routes: {len(manifest['reference'])}; total routes: {len(manifest['all'])}; present: {len(pages)}")
print(f'Local link occurrences checked: {links}; assets: {assets}; anchors: {anchors}')
if errors:
    print('\n'.join(errors)); sys.exit(1)
print('PASS: all exported routes, local links/assets, anchors, and h1 counts.')
