import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {dirname, join} from 'node:path';
import * as metrics from '../src/core/render-constants.mjs';

const require = createRequire(import.meta.url);
const engine = require('../package.json');
const phaser = require('phaser/package.json');
const dimensions = ['MAP_DEFAULT_ZOOM','MAP_TILE_WIDTH','MAP_TILE_HEIGHT','TOWN_TILE_WIDTH',
  'TOWN_TILE_HEIGHT','HUMAN_BODY_HEIGHT','MAP_ELEVATION_HEIGHT','MAP_BASE_THICKNESS',
  'BUILDING_RENDER_BLOCK_HEIGHT','HUMAN_REST_HEIGHT_RATIO'];
const entryNames = {
  field: ['field-renderer.mjs','town-renderer.mjs','game-render-profile.mjs'],
  battle: ['battle-renderer.mjs'],
};

export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

/** 게임은 데이터와 진입점만 제공하고 엔진이 배포 파일 구성과 무결성 기록을 관리한다. */
export async function buildRenderer({build, kind, version, output, entries}) {
  if (version !== engine.version || !entryNames[kind] || !/^\d+\.\d+\.\d+$/.test(version) || phaser.version !== engine.peerDependencies.phaser)
    throw Error('렌더러 또는 Phaser 버전 오류');
  const names = entryNames[kind];
  if (Object.keys(entries).length !== names.length || names.some(name => !entries[name]?.entry))
    throw Error('렌더러 진입점 불일치');
  const files = {};
  await mkdir(output, {recursive:true});
  async function emit(name, bytes) {
    await writeFile(join(output,name), bytes);
    files[name] = sha256(bytes);
  }
  async function bundle(name, {entry, plugins=[], loader={}}) {
    // 임시 작업본의 에셋 심볼릭 링크도 일반 빌드와 같은 상대 경로로 기록한다.
    const result = await build({entryPoints:[entry], preserveSymlinks:true, bundle:true, write:false, format:'esm',
      platform:'browser', target:'es2022', minify:name==='phaser.mjs', legalComments:'eof', plugins, loader});
    await emit(name, result.outputFiles[0].contents);
  }
  for (const name of names) await bundle(name, entries[name]);
  const manifest = [
    `package: '@slime/${kind}-renderer'`, `version: '${version}'`,
    'source_repository: slime-engine', `source_path: src/${kind}`,
    `engine_version: '${engine.version}'`, 'adapter_repository: slime-frontend',
    `adapter_path: packages/${kind}-renderer`
  ];
  if (kind === 'field') {
    const runtime = dirname(require.resolve('phaser/package.json'));
    await bundle('phaser.mjs', {entry:join(runtime,'dist/phaser.esm.js')});
    await emit('LICENSE.phaser.md',await readFile(join(runtime,'LICENSE.md')));
    manifest.push(`engine: 'Phaser ${phaser.version}'`, 'metrics:');
    for (const key of dimensions) {
      if (!Number.isFinite(metrics[key]) || metrics[key]<=0) throw Error('렌더 크기 오류: '+key);
      manifest.push(`  ${key}: ${metrics[key]}`);
    }
  }
  manifest.push('files:', ...Object.entries(files).map(([name,hash])=>`  ${name}: ${hash}`));
  await writeFile(join(output,'manifest.yaml'), manifest.join('\n')+'\n');
}
