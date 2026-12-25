import {execFileSync} from 'node:child_process';
import {mkdir, mkdtemp, readFile, rename, writeFile, rm} from 'node:fs/promises';
import {join, relative} from 'node:path';
import {build} from 'esbuild';
import {buildDistribution, sha256} from './renderers.mjs';

const pkg = JSON.parse(await readFile('package.json','utf8'));
const release = join('releases',pkg.version);
await mkdir('releases',{recursive:true});
const stage = await mkdtemp('releases/.stage-');
const [packed] = JSON.parse(execFileSync('npm',['pack','--ignore-scripts','--json','--pack-destination',stage],{encoding:'utf8'}));
const entries = Object.fromEntries(Object.entries(pkg.exports)
  .filter(([key])=>/^\.\/[a-z]+$/.test(key) && key!=='./renderers')
  .map(([key,value])=>[key.slice(2),value]));
// 분할 번들로 서로 다른 진입점에서도 클래스와 캐시를 공유한다.
const output = await buildDistribution(build, {entryPoints:entries, splitting:true,
  outdir:stage, outExtension:{'.js':'.mjs'}});
for (const file of output) await writeFile(file.path, file.contents);
const files = {};
for (const filename of ["LICENSE","README.md"]) await writeFile(join(stage,filename),await readFile(filename));
for (const path of [join(stage,'LICENSE'),join(stage,'README.md'),join(stage,packed.filename), ...output.map(file=>file.path).sort()]) {
  files[relative(stage,path)] = sha256(await readFile(path));
}
await writeFile(join(stage,'manifest.json'), JSON.stringify({
  name:pkg.name, version:pkg.version, phaser:pkg.peerDependencies.phaser, files
},null,2)+'\n');
try {
  await rename(stage,release);
} catch (error) {
  if (!['EEXIST','ENOTEMPTY'].includes(error.code)) throw error;
  try {
    for (const file of ['manifest.json', ...Object.keys(files)]) {
      if (!(await readFile(join(stage,file))).equals(await readFile(join(release,file))))
        throw Error('동일 버전의 릴리스 내용이 다릅니다. 버전을 올리세요.');
    }
  } finally {
    await rm(stage,{recursive:true});
  }
}
console.log(release);
