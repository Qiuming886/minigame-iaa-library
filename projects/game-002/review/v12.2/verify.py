"""Rebuild WeChat, check every JS/MJS and inline script, then run the full suite."""
from pathlib import Path
from html.parser import HTMLParser
import hashlib, json, subprocess
ROOT=Path(__file__).resolve().parents[2]
OUT=Path(__file__).resolve().parent
build=subprocess.run(['node','scripts/build-wechat.mjs'],cwd=ROOT,text=True,capture_output=True)
(OUT/'build.log').write_text(build.stdout+build.stderr)
if build.returncode: raise SystemExit(build.returncode)
class Scripts(HTMLParser):
    def __init__(self):super().__init__();self.active=False;self.parts=[];self.scripts=[]
    def handle_starttag(self,tag,attrs):
        if tag=='script':
            attrs=dict(attrs);self.active='src' not in attrs and attrs.get('type','') in ('','module','text/javascript');self.parts=[]
    def handle_data(self,data):
        if self.active:self.parts.append(data)
    def handle_endtag(self,tag):
        if tag=='script' and self.active:self.scripts.append(''.join(self.parts));self.active=False
syntax=[];failed=[]
def check(label,source):
    result=subprocess.run(['node','--input-type=module','--check'],input=source,text=True,capture_output=True)
    syntax.append(f'{label}: {"PASS" if result.returncode==0 else "FAIL"}')
    if result.returncode:failed.append(label);syntax.append(result.stderr)
files=sorted([*ROOT.rglob('*.js'),*ROOT.rglob('*.mjs')])
for path in files:check(str(path.relative_to(ROOT)),path.read_text())
inline_count=0
for path in sorted(ROOT.glob('*.html')):
    parser=Scripts();parser.feed(path.read_text())
    for i,source in enumerate(parser.scripts,1):check(f'{path.name} inline script {i}',source);inline_count+=1
syntax.append(f'TOTAL: {len(files)} JS/MJS files + {inline_count} inline scripts; failures: {len(failed)}')
(OUT/'syntax-check.txt').write_text('\n'.join(syntax)+'\n')
result=subprocess.run(['node','--test',*sorted(str(p.relative_to(ROOT)) for p in (ROOT/'test').glob('*.test.js'))],cwd=ROOT,text=True,capture_output=True)
(OUT/'unit-tests.tap').write_text(result.stdout+result.stderr)
shared=sorted((ROOT/'wechat-minigame/src').glob('*.js'))
sync={p.name:p.read_bytes()==(ROOT/'src'/p.name).read_bytes() for p in shared}
summary={'buildExitCode':build.returncode,'sharedModulesSynced':sync,'syntaxJsMjsFiles':len(files),'syntaxInlineScripts':inline_count,'syntaxFailures':failed,'testCommand':'node --test test/*.test.js','testExitCode':result.returncode,'tapSummary':[line for line in result.stdout.splitlines() if line.startswith(('# tests ','# pass ','# fail ','# skipped ','# cancelled '))],'browserVerification':'Unavailable: browser access host unavailable; no real-device claim.'}
(OUT/'verification.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n')
(OUT/'source-sha256.json').write_text(json.dumps({str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in [*files,ROOT/'index.html',ROOT/'styles.css']},indent=2)+'\n')
print(json.dumps(summary,ensure_ascii=False,indent=2))
raise SystemExit(1 if failed or not all(sync.values()) else result.returncode)
