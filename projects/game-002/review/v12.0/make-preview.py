"""Offline review copy: production modules + isolated in-memory save, no server needed."""
from pathlib import Path
from functools import cache
import base64, json, re, subprocess
root=Path(__file__).resolve().parents[2]
seed_code="""
import { GameModel } from './src/model.js';
import { rankFor } from './src/config.js';
const g=new GameModel(null,()=>.5);
Object.assign(g.state,{stage:16,maxStage:16,wallet:10000000,pigs:[],rankPromotion:rankFor(16)});
g.state.covers=g.makeCovers(16);g.fillTable();
g.state.home.nest=[1,1,2,3,4,5,6,8];g.state.home.pigNames=['暴富','旺财','摸鱼王','元宝','','','',''];g.state.home.shiny=[true,false,true,false,false,false,false,true];g.state.home.highestLevel=8;
console.log(g.save());
"""
save=subprocess.check_output(['node','--input-type=module'],input=seed_code,text=True,cwd=root).strip()
@cache
def module(path):
    path=Path(path);source=path.read_text()
    if path.name=='main.js':
        source=source.replace('localStorage','reviewStorage')
        source="const reviewStorage={value:"+json.dumps(save,ensure_ascii=False)+",getItem(){return this.value;},setItem(k,v){this.value=v;}};\n"+source
    source=re.sub(r'''(from\s*|import\s*)['"](\./[^'"]+)['"]''',lambda m:m[1]+json.dumps(module((path.parent/m[2]).resolve())),source)
    return 'data:text/javascript;base64,'+base64.b64encode(source.encode()).decode()
html=(root/'index.html').read_text().replace('<link rel="stylesheet" href="./styles.css">','<style>'+(root/'styles.css').read_text()+'</style>')
html=html.replace('<title>月底救急：狂砸小猪罐</title>','<title>V12 离线验收预览（独立存档）</title>')
html=html.replace('src="./src/main.js"','src="'+module(root/'src/main.js')+'"')
(root/'review/v12.0/offline-preview.html').write_text(html)
print('Offline preview generated with isolated review storage.')
