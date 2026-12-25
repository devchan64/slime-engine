import {readFile, writeFile} from 'node:fs/promises';

const metadata = new URL('../package.json', import.meta.url);
const lock = new URL('../package-lock.json', import.meta.url);
const output = new URL('../src/version.mjs', import.meta.url);
const {version} = JSON.parse(await readFile(metadata, 'utf8'));
const {packages, version: locked} = JSON.parse(await readFile(lock, 'utf8'));
if (!/^\d+\.\d+\.\d+$/.test(version) || version !== locked || packages[''].version !== version) {
  throw Error('엔진 패키지와 npm 잠금 버전을 확인하세요.');
}

// 브라우저에서는 Node의 파일 API나 JSON 모듈 없이 같은 값을 읽는다.
const source = `// package.json에서 자동 생성합니다.\nexport const ENGINE_VERSION = '${version}';\n`;
const existing = await readFile(output, 'utf8').catch(error => {
  if (error.code !== 'ENOENT') throw error;
});
if (existing !== source) await writeFile(output, source);
