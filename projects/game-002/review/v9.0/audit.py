"""Re-run syntax/static/size checks and build the dependency-free Web runtime ZIP."""
from pathlib import Path
from html.parser import HTMLParser
import hashlib
import json
import re
import subprocess
import zipfile

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'review/v9.0'
class Scripts(HTMLParser):
    def __init__(self):
        super().__init__(); self.active = False; self.parts = []; self.scripts = []
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'script':
            self.active = 'src' not in attrs and attrs.get('type', '') in ('', 'module', 'text/javascript')
            self.parts = []
    def handle_data(self, data):
        if self.active: self.parts.append(data)
    def handle_endtag(self, tag):
        if tag == 'script' and self.active:
            self.scripts.append(''.join(self.parts)); self.active = False

syntax = []
for path in sorted(ROOT.rglob('*.js')):
    result = subprocess.run(['node', '--input-type=module', '--check'], input=path.read_text(), text=True, capture_output=True)
    syntax.append(f'{path.relative_to(ROOT)}: {"PASS" if result.returncode == 0 else result.stderr}')
    assert result.returncode == 0, syntax[-1]
js_count = len(syntax)
inline_count = 0
for path in sorted(ROOT.glob('*.html')):
    parser = Scripts(); parser.feed(path.read_text())
    for i, source in enumerate(parser.scripts):
        result = subprocess.run(['node', '--input-type=module', '--check'], input=source, text=True, capture_output=True)
        syntax.append(f'{path.name} inline script {i+1}: {"PASS" if result.returncode == 0 else result.stderr}')
        assert result.returncode == 0, syntax[-1]
        inline_count += 1
(OUT / 'syntax-check.txt').write_text('\n'.join(syntax) + f'\nTOTAL: {js_count} JS files + {inline_count} inline scripts passed\n')

runtime = [ROOT / 'index.html', ROOT / 'styles.css', *sorted((ROOT / 'src').glob('*.js'))]
files = [{'path': str(p.relative_to(ROOT)), 'bytes': p.stat().st_size, 'sha256': hashlib.sha256(p.read_bytes()).hexdigest()} for p in runtime]
for path in runtime:
    source = path.read_text().replace('http://www.w3.org/2000/svg', 'svg-namespace')
    assert not re.search(r'https?://|cdn\.|THREE\.|three\.js|new Image\(|\.(?:mp3|wav|ogg|mp4|png|jpe?g)\b', source, re.I), path
    for ref in re.findall(r"(?:from\s*|import\s*)['\"]([^'\"]+)['\"]", source):
        assert ref.startswith('.') and (path.parent / ref).is_file(), (path, ref)
html = (ROOT / 'index.html').read_text()
ids = re.findall(r'\bid="([^"]+)"', html)
assert len(set(ids)) == len(ids)
refs = re.findall(r'(?:src|href)="([^"]+)"', html)
assert all((ROOT / ref).is_file() for ref in refs)
css = (ROOT / 'styles.css').read_text()
assert css.count('{') == css.count('}')
assert 'viewport-fit=cover' in html and 'user-scalable=no' in html
assert all(f'env(safe-area-inset-{s}' in css for s in ['top','bottom','left','right'])

bundle = OUT / 'game-002-v9-web.zip'
with zipfile.ZipFile(bundle, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for path in runtime: z.write(path, path.relative_to(ROOT))
with zipfile.ZipFile(bundle) as z: assert z.testzip() is None
summary = {
    'runtimeFiles': len(files), 'runtimeBytes': sum(f['bytes'] for f in files),
    'zipBytes': bundle.stat().st_size, 'zipSha256': hashlib.sha256(bundle.read_bytes()).hexdigest(),
    'jsSyntaxFiles': js_count, 'inlineScripts': inline_count, 'uniqueHtmlIds': len(ids),
    'externalRuntimeDependencies': 0, 'runtimeMediaFiles': 0,
    'unusedArchiveAssetBytes': sum(p.stat().st_size for p in (ROOT / 'assets').rglob('*') if p.is_file()),
    'localEntryReferences': refs, 'files': files,
}
(OUT / 'static-check.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2)+'\n')
(OUT / 'source-sha256.json').write_text(json.dumps({f['path']: f['sha256'] for f in files}, indent=2)+'\n')
print(json.dumps({k: v for k, v in summary.items() if k != 'files'}, ensure_ascii=False, indent=2))
