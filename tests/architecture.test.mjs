import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const dependencies = {
  core: [], surface: ['core'], field: ['core','surface'],
  animation: [], camera: ['core','surface','field'],
  actor: ['core','surface','camera','animation'],
  town: ['core','surface','field','camera'],
  battle: ['core','surface','camera','actor','animation'],
  story: [], maze: [], audio: [], resources: [],
};
const environment = /\b(document|window|requestAnimationFrame|cancelAnimationFrame|Phaser)\b|new (Audio|Image)\(/;
const calculations = new Set(['field/terrain.mjs','field/placement.mjs','field/occlusion.mjs','field/shadows.mjs','battle/playback.ts','actor/spritePlayback.ts','field/effect-frames.mjs']);

test('소스와 타입 가져오기의 의존 방향 및 플랫폼 경계', () => {
  for (const file of fs.globSync('src/**/*.{ts,mjs,mts}')) {
    const [,owner] = file.split('/');
    if (owner.startsWith('version.')) continue;
    assert.ok(Object.hasOwn(dependencies,owner),file);
    const adapter = file.includes('/adapters/');
    const source = fs.readFileSync(file,'utf8');
    if (!adapter && !file.endsWith('.d.mts')) assert.doesNotMatch(source,environment,file);
    const pure = calculations.has(file.slice(4));
    const parsed = ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true);
    for (const {fileName} of ts.preProcessFile(parsed.text,true,true).importedFiles) {
      if (fileName === 'phaser' && (adapter || file === 'src/field/field-renderer.d.mts')) continue;
      const target = fileName.startsWith('.') ? path.join(path.dirname(file),fileName) :
        fileName.replace(/^@slime\/engine\//,'src/');
      const [,module] = target.split('/');
      const edge = file+' → '+fileName;
      assert.ok(target.startsWith('src/'),edge);
      if (pure) assert.doesNotMatch(target,/\/adapters\/|field-renderer\.mjs|actionTimeline\.js/,edge);
      if (module === owner || module === 'version.mjs') continue;
      assert.ok(dependencies[owner].includes(module),edge);
    }
  }
});
