import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {globSync, readFileSync, mkdirSync, writeFileSync, mkdtempSync, rmSync} from 'node:fs';
import {relative, resolve, dirname} from 'node:path';

const PACKAGE = '../../package.json';
const TEMP = '../../.tmp';
const CONFIG = 'typedoc.json';
const PROJECT = 'tsconfig.json';
const OUTPUT = '../../.tmp/api';
const TYPEDOC = './node_modules/typedoc/bin/typedoc';
const ENTRY_PREFIX = 'api-entries-';
const DIST = './dist/';
const SOURCE = './src/';
const SOURCE_ROOT = resolve(dirname(PACKAGE), SOURCE);
const JS = /\.js$/;
const WILDCARD = '*';
const engine = JSON.parse(readFileSync(PACKAGE, 'utf8'));
const root = resolve(dirname(PACKAGE));

// 빌드 산출물이 없어도 주석과 타입을 원본에서 읽는다.
mkdirSync(TEMP, {recursive:true});
const directory = mkdtempSync(resolve(TEMP, ENTRY_PREFIX));
try {
  const entries = createEntries(directory);
  const project = resolve(directory, PROJECT);
  const options = resolve(directory, CONFIG);
  writeFileSync(project, JSON.stringify({
    extends:resolve(root, PROJECT),
    compilerOptions:{allowJs:true, rootDir:root, noEmit:true},
    files:entries, include:[],
  }));
  writeFileSync(options, JSON.stringify({
    name:engine.name + ' ' + engine.version, entryPoints:entries,
    tsconfig:project, out:resolve(OUTPUT), readme:resolve('README.md'),
    disableSources:true, validation:{notExported:false, notDocumented:true},
    requiredToBeDocumented:['Class','Function','Interface','TypeAlias','Variable','Method','Accessor','Constructor'], treatWarningsAsErrors:true,
  }));
  const cli = fileURLToPath(import.meta.resolve(TYPEDOC));
  execFileSync(process.execPath, [cli, '--options', options, ...process.argv.slice(2)], {stdio:'inherit'});
  console.log(`공개 경로 ${entries.length}개 검증 완료`);
} finally {
  rmSync(directory, {recursive:true, force:true});
}

function createEntries(directory) {
  const entries = [];
  for (const [key, target] of Object.entries(engine.exports)) {
    const pattern = target.replace(DIST, SOURCE).replace(JS, '.ts');
    const files = globSync(pattern.replace(WILDCARD, '**/*'), {cwd:root}).sort();
    if (!files.length) throw Error(`공개 진입점 누락 ${key}`);
    for (const file of files) {
      const name = key.includes(WILDCARD) ? relative(SOURCE_ROOT, resolve(root, file)).replaceAll('\\', '/').replace(/\.ts$/, '') : key.slice(2);
      const entry = resolve(directory, name + '.mts');
      mkdirSync(dirname(entry), {recursive:true});
      const specifier = relative(dirname(entry), resolve(root, file)).replaceAll('\\', '/').replace(/\.ts$/, '.js');
      writeFileSync(entry, `/** @module ${engine.name}/${name} */\nexport * from '${specifier}';\n`);
      entries.push(entry);
    }
  }
  return entries;
}
