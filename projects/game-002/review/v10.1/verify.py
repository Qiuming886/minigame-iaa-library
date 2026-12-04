"""Run the V10.1 brief's per-file module syntax check and complete Node suite."""
from pathlib import Path
from html.parser import HTMLParser
import json
import subprocess

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).resolve().parent


class InlineScripts(HTMLParser):
    def __init__(self):
        super().__init__()
        self.active = False
        self.parts = []
        self.scripts = []

    def handle_starttag(self, tag, attrs):
        if tag == 'script':
            attrs = dict(attrs)
            self.active = 'src' not in attrs and attrs.get('type', '') in ('', 'module', 'text/javascript')
            self.parts = []

    def handle_data(self, data):
        if self.active:
            self.parts.append(data)

    def handle_endtag(self, tag):
        if tag == 'script' and self.active:
            self.scripts.append(''.join(self.parts))
            self.active = False


syntax = []
failed = []


def check(label, source):
    result = subprocess.run(['node', '--input-type=module', '--check'], input=source, text=True, capture_output=True)
    syntax.append(f'{label}: {"PASS" if result.returncode == 0 else "FAIL"}')
    if result.returncode:
        failed.append(label)
        syntax.append(result.stderr)


js_files = sorted(ROOT.rglob('*.js'))
for path in js_files:
    check(str(path.relative_to(ROOT)), path.read_text())
inline_count = 0
for path in sorted(ROOT.glob('*.html')):
    parser = InlineScripts()
    parser.feed(path.read_text())
    for i, source in enumerate(parser.scripts, 1):
        check(f'{path.name} inline script {i}', source)
        inline_count += 1
syntax.append(f'TOTAL: {len(js_files)} JS files + {inline_count} inline scripts; failures: {len(failed)}')
(OUT / 'syntax-check.txt').write_text('\n'.join(syntax) + '\n')

# Expand the same glob as `node --test test/*.test.js`, without a shell.
tests = sorted(str(p.relative_to(ROOT)) for p in (ROOT / 'test').glob('*.test.js'))
result = subprocess.run(['node', '--test', *tests], cwd=ROOT, text=True, capture_output=True)
(OUT / 'unit-tests.tap').write_text(result.stdout + result.stderr)
summary = {'syntaxJsFiles': len(js_files), 'syntaxInlineScripts': inline_count, 'syntaxFailures': failed,
           'testCommand': 'node --test test/*.test.js', 'testExitCode': result.returncode,
           'tapSummary': [line for line in result.stdout.splitlines() if line.startswith(('# tests ', '# pass ', '# fail ', '# skipped '))]}
(OUT / 'verification.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2) + '\n')
print(json.dumps(summary, ensure_ascii=False, indent=2))
raise SystemExit(1 if failed else result.returncode)
