import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
export const SHARED_MODULES = ['config', 'model', 'progression', 'panorama', 'doodleStage', 'homeArt', 'vfx2d', 'iaa', 'audio', 'roadmapView', 'albumView', 'titleView', 'icons', 'titleLogo', 'homeResidents', 'journey'];

// Only optional, explicit host discovery may mention DOM globals. H5 views keep
// their own guarded doc reference; they are never instantiated by the wx entry.
export function validateSource(source, name) {
  if (/(?:https?:)?\/\/[^\s'"`]+\.[a-z]{2,}(?:[/:]|\b)/i.test(source)) throw new Error(`${name}: external URL`);
  const code=source.replace(/\/\*[\s\S]*?\*\//g,'').replace(/^\s*\/\/.*$/gm,'');
  if (/(?<![\w.])(?:document|window)\s*(?:\.|\[)/.test(code)) throw new Error(`${name}: unguarded DOM global`);
  if (/globalThis\.(?:document|window)\./.test(code)) throw new Error(`${name}: unguarded host DOM access`);
  for(const match of source.matchAll(/(?:from\s*|import\s*)['"]([^'"]+)['"]/g)) {
    if (!match[1].startsWith('./')) throw new Error(`${name}: non-local import ${match[1]}`);
  }
}

export async function buildWechat() {
  const target=path.join(root,'wechat-minigame','src');
  const sources=await Promise.all(SHARED_MODULES.map(async name=>({name:`${name}.js`,source:await readFile(path.join(root,'src',`${name}.js`),'utf8')})));
  // Validate the entire source set before mutating the generated tree.
  for(const {name,source} of sources)validateSource(source,name);
  await mkdir(target,{recursive:true});
  for(const {name,source} of sources)await writeFile(path.join(target,name),source);
  for(const name of await readdir(path.join(root,'wechat-minigame')))if(name.endsWith('.js')) {
    const source=await readFile(path.join(root,'wechat-minigame',name),'utf8');validateSource(source,name);
    if (/\b(?:document|window)\s*[?.[]/.test(source))throw new Error(`${name}: native entry must not use DOM`);
  }
  // Read back to detect partial or stale copies rather than merely logging success.
  for(const {name,source} of sources)if(await readFile(path.join(target,name),'utf8')!==source)throw new Error(`${name}: sync mismatch`);
  console.log(`WeChat: synced ${sources.length} shared modules; local imports, no external URLs or strong DOM dependency.`);
  return sources.length;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await buildWechat();
