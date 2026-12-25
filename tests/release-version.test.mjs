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
