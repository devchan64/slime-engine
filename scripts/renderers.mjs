import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {basename, dirname, join, resolve} from 'node:path';
import * as metrics from '../src/core/render-constants.mjs';

const require = createRequire(import.meta.url);
const engine = require('../package.json');
const phaser = require('phaser/package.json');
const dimensions = ['MAP_DEFAULT_ZOOM','MAP_TILE_WIDTH','MAP_TILE_HEIGHT','TOWN_TILE_WIDTH',
  'TOWN_TILE_HEIGHT','HUMAN_BODY_HEIGHT','MAP_ELEVATION_HEIGHT','MAP_BASE_THICKNESS',
  'BUILDING_RENDER_BLOCK_HEIGHT','HUMAN_REST_HEIGHT_RATIO'];
const FIELD_RENDERER_KIND = 'field';
const entryNames = {
  [FIELD_RENDERER_KIND]: ['field-renderer.mjs','town-renderer.mjs','game-render-profile.mjs'],
  battle: ['battle-renderer.mjs'],
};

/** 배포 파일의 내용을 SHA-256으로 요약해 16진수 문자열로 반환한다. */
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

const MODULE_EXTENSION = '.mjs';
const MAP_EXTENSION = '.map';
const DEBUG_DIRECTORY = 'debug';

function moduleSummary(result) {
  const entries = new Map();
  let bytes = 0;
  for (const [name, output] of Object.entries(result.metafile.outputs)) {
    if (!name.endsWith(MODULE_EXTENSION)) continue;
    bytes += output.bytes;
    if (output.entryPoint) entries.set(output.entryPoint, [...output.exports].sort());
  }
  return {entries, bytes};
}

/** 동일 입력의 압축 전후 공개 이름을 대조한다. 외부 디버그 맵은 전송 크기에 포함하지 않는다. */
export async function buildDistribution(build, options) {
  const common = {...options, bundle:true, write:false, metafile:true, format:'esm',
    platform:'browser', target:'es2022', legalComments:'eof'};
  const original = moduleSummary(await build(common));
  const result = await build({...common, minify:true, sourcemap:'external', sourcesContent:false});
  const compact = moduleSummary(result);
  if (!original.entries.size || original.entries.size !== compact.entries.size)
    throw Error('배포 진입점 수가 일치하지 않습니다.');
  for (const [entry, names] of original.entries) {
    if (JSON.stringify(names) !== JSON.stringify(compact.entries.get(entry)))
      throw Error('압축 후 공개 API 불일치 ' + entry);
  }
  const outputs = new Map(result.outputFiles.map(file=>[file.path,file]));
  for (const [name, metadata] of Object.entries(result.metafile.outputs)) {
    if (!name.endsWith(MODULE_EXTENSION)) continue;
    const path = resolve(name);
    const file = outputs.get(path);
    // 재수출만 하는 진입점의 소스 위치는 가져오는 공유 청크에 기록된다.
    const reexportOnly = metadata.imports.length > 0 && !Object.keys(metadata.inputs).length;
    const map = JSON.parse(outputs.get(path + MAP_EXTENSION)?.text ?? 'null');
    if (map?.version !== 3 || (!reexportOnly && !map.mappings) || map.sourcesContent || file.text.includes('//# sourceMappingURL='))
      throw Error('외부 소스맵 오류 ' + basename(path));
  }
  console.log(options.outfile ?? 'engine', original.bytes, '→', compact.bytes, 'bytes');
  return result.outputFiles;
}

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
    const files = await buildDistribution(build, {entryPoints:[entry], outfile:name,
      preserveSymlinks:true, plugins, loader});
    // 디버그 파일은 로컬 릴리스에만 두고 GUI의 다운로드 목록에서는 제외한다.
    const debug = join(output, DEBUG_DIRECTORY);
    await mkdir(debug, {recursive:true});
    for (const file of files) {
      if (basename(file.path) === name) await emit(name, file.contents);
      else if (basename(file.path) === name + MAP_EXTENSION)
        await writeFile(join(debug, basename(file.path)), file.contents);
      else throw Error('예상하지 못한 렌더러 출력 ' + file.path);
    }
  }
  for (const name of names) await bundle(name, entries[name]);
  const manifest = [
    `package: '@slime/${kind}-renderer'`, `version: '${version}'`,
    'source_repository: slime-engine', `source_path: src/${kind}`,
    `engine_version: '${engine.version}'`, 'adapter_repository: slime-frontend',
    `adapter_path: packages/${kind}-renderer`
  ];
  if (kind === FIELD_RENDERER_KIND) {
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
