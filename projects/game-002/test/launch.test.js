import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENABLE_AD_PREVIEW } from '../src/config.js';
const root=fileURLToPath(new URL('../',import.meta.url));
const read=file=>readFileSync(resolve(root,file),'utf8');
const files=['index.html','styles.css',...readdirSync(resolve(root,'src')).filter(f=>f.endsWith('.js')).map(f=>'src/'+f)];

test('production entry graph is entirely local and contains no media, CDN or runtime network dependencies',()=>{
 for(const file of files){
   const text=read(file).replace(/http:\/\/www\.w3\.org\/2000\/svg/g,'svg-namespace');
   assert.doesNotMatch(text,/https?:\/\/|(?:fetch|XMLHttpRequest|WebSocket)\s*\(|THREE\.|three\.js|new Image\(|\.(?:mp3|wav|ogg|mp4|png|jpe?g)\b/i,file);
   for(const m of text.matchAll(/(?:from\s*|import\s*)['"]([^'"]+)['"]/g)){
     assert.ok(m[1].startsWith('.'),`${file}: external module ${m[1]}`);
     assert.ok(existsSync(resolve(root,dirname(file),m[1])),`${file}: missing ${m[1]}`);
   }
 }
 for(const m of read('index.html').matchAll(/(?:src|href)="([^"]+)"/g))assert.ok(existsSync(resolve(root,m[1])),m[1]);
 assert.equal(ENABLE_AD_PREVIEW,false,'submission must never simulate rewarded ads');
});

test('HTML IDs are unique and every literal DOM lookup resolves',()=>{
 const html=read('index.html'),ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]),known=new Set(ids);
 assert.equal(known.size,ids.length);
 for(const file of files.filter(f=>f.endsWith('.js')))for(const m of read(file).matchAll(/(?:\$|getElementById)\(['"]([^'"]+)['"]\)/g))assert.ok(known.has(m[1]),`${file}: ${m[1]}`);
});

test('mobile viewport and action, room and overlay safe areas remain configured',()=>{
 const html=read('index.html'),css=read('styles.css');
 assert.match(html,/name="viewport"[^>]*viewport-fit=cover/);assert.match(html,/name="viewport"[^>]*user-scalable=no/);
 for(const side of ['top','bottom','left','right'])assert.ok(css.includes(`env(safe-area-inset-${side}`));
 assert.match(css,/\.result,\.stamina-modal,\.scratch-modal,\.roadmap-modal\{[^}]*safe-area-inset-bottom/);
 assert.equal((css.match(/\{/g)||[]).length,(css.match(/\}/g)||[]).length);
});
