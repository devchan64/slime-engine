import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {FIELD_RENDERER_VERSION} from '@slime/engine/field';
import {FIELD_SURFACE_VERSION} from '@slime/engine/surface';
import {buildRenderer} from '@slime/engine/renderers';

const {version} = JSON.parse(await readFile(new URL('../package.json', import.meta.url)));
test('필드와 표면의 공개 상수는 엔진 패키지 버전을 반환한다', () => {
  assert.equal(FIELD_RENDERER_VERSION, version);
  assert.equal(FIELD_SURFACE_VERSION, version);
});

for (const kind of ['field', 'battle']) {
  test(kind + ' 빌드는 엔진과 다른 배포 번호를 진입점 처리 전에 거부한다', async () => {
    await assert.rejects(buildRenderer({kind, version:'1.0.300'}), /버전 오류/);
  });
}

test('임시 작업본과 일반 빌드는 에셋의 논리 경로를 공통으로 사용한다', async () => {
  const stop = new Error('빌드 설정 검사 완료');
  const options = {
    kind: 'battle', version, output: '.', entries: {'battle-renderer.mjs': {entry: 'example.ts'}},
    build(config) {
      assert.equal(config.preserveSymlinks, true);
      throw stop;
    },
  };
  await assert.rejects(buildRenderer(options), error => error === stop);
});

test('배포 모듈은 외부 맵과 분리되고 공개 호출과 객체 키를 유지한다', async () => {
  const {build} = await import('esbuild');
  const {buildDistribution} = await import('@slime/engine/renderers');
  const source = '/*! license */ export function readPosition(record) { const currentPosition = record.position; return currentPosition.column; }';
  const files = await buildDistribution(build, {
    stdin: {contents:source, sourcefile:'position.ts', loader:'ts'}, outfile:'position.mjs',
  });
  const code = files.find(file=>file.path.endsWith('.mjs')).text;
  const map = JSON.parse(files.find(file=>file.path.endsWith('.map')).text);
  assert.ok(code.length < source.length);
  assert.match(code,/license/);
  assert.doesNotMatch(code,/sourceMappingURL|currentPosition/);
  assert.equal(map.sourcesContent,undefined);
  assert.ok(map.mappings.length);
  const api = await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
  assert.deepEqual(Object.keys(api),['readPosition']);
  assert.equal(api.readPosition({position:{column:17}}),17);
});
