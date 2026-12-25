# @slime/engine

문서 버전: main

SLIME 게임과 개발 도구의 공용 ESM 라이브러리입니다. 최초 이관 기준은 slime-frontend 21edfd4입니다. 라이선스는 [LICENSE](LICENSE)를 따릅니다.

[개체 방향과 셀 애니메이션](docs/actor-animation.md)

## 개발과 배포

Node.js 22와 npm을 준비하고 저장소 루트에서 실행합니다. 이 패키지는 라이브러리이므로 단독 서버나 접속 포트가 없습니다.

```sh
npm ci
npm test
npm pack --dry-run
```

테스트 결과에서 실패가 0건이고 패키지 파일 목록이 출력되면 준비가 끝납니다. 실제 배포용 tgz가 필요할 때만 `npm pack`을 실행합니다. 테스트는 TypeScript 컴파일 후 브라우저나 별도 게임 데이터 없이 실행됩니다. 배포 파일에는 원본 모듈과 애니메이션 컴파일 결과, 타입 선언이 들어갑니다. 소비자는 Phaser 3.90.0을 제공합니다.

| 진입점 | 기능 |
|---|---|
| @slime/engine/audio | 브라우저 배경음악 반복 재생, 음량, 자동재생 재시도와 수명 관리 |
| @slime/engine/core | 렌더링 상수 |
| @slime/engine/surface | 높이와 투영, 교량 및 다층 이동 계산 |
| @slime/engine/field | 필드 렌더러와 지형 효과 |
| @slime/engine/resources | 리소스 중복 제거 및 비동기 로딩 |
| @slime/engine/animation | 셀 재생, Phaser 객체 연결, 신체 높이 및 픽셀 정렬 |
| @slime/engine/town | 건물 크기·블록 기하·전면 깊이·스프라이트와 출입구 마커 연결 |
| @slime/engine/camera | 회전·투영·배경 경계·타일 및 개체 뷰포트 캐시·포인터 제스처 |
| @slime/engine/actor | 개체 선택·배치·그림자·시트 재생·방향·필드 이동 보간 |
| @slime/engine/battle | 전투 무대·배치·타격 시점·반응·결과 표시와 전장 경계 |

리소스 URL, 게임 상태, 카탈로그와 번역은 호출자가 제공합니다. 애플리케이션 소스를 직접 참조하지 않습니다.

배포 시 패키지 버전을 올리고 필드 배포 계약이 변경되면 FIELD_RENDERER_VERSION도 갱신합니다. 소비 저장소에서 생성한 tgz를 vendor에 넣고 npm install로 잠금 파일을 갱신합니다. npm 레지스트리 게시를 막기 위해 private 설정을 유지합니다.

## 0.2.0 연동

- `drawCityBuildingSprite`에는 게임에서 쓰는 Phaser 인스턴스와 Scene을 넘깁니다. 마지막 인자인 마커 생성 함수를 생략하면 출입구 표시를 만들지 않습니다.
- `FieldMotion` 생성자에 한 칸 이동 시간과 걷기 한 주기 시간을 밀리초로 넘깁니다. `sync`에는 확정된 이동만 전달합니다. 이동 허용 여부와 요청 간격은 호출자가 결정합니다.
- `createBoardActorAnimation`은 재생 FPS를 명시적으로 받습니다. 배경 색상과 캐릭터 원본 방향 등 콘텐츠 설정도 게임에서 결정합니다.

## 0.3.0 전투 재생

`prepareBattlePlayback`에 프레임 길이와 확정된 타격 결과를 넘깁니다. 시간 단위는 밀리초입니다. 배치 대기가 끝나기 전에는 이전 클립 시각을 -1로 유지하고, 이후 `advanceBattlePlayback`이 반환하는 시계와 반응 상태를 다음 프레임에 전달합니다. 추가 시각 효과용 `visualOnly` 마커에는 피해량을 복제하지 않습니다.

`sampleBattleCombatant`로 각 전투자의 위치와 재생 상태를 계산하고 `renderBattleSceneFrame`에 같은 그림자 레이어를 전달합니다. Phaser 장면, 텍스처, 시트별 배율과 번역은 소비자가 제공합니다. `BattleResultOverlay`는 번역된 표시 요소와 체력 문구를 만드는 콜백을 받습니다. 장면 종료 시 `clear()`로 남은 표시 객체를 해제합니다. 실제 캔버스 분석과 결과 표시는 브라우저에서 실행합니다.

## 독립 릴리스와 관리 도구 배포

Node.js 22에서 `npm ci` 후 `npm run release`를 실행합니다. 테스트가 통과하면 `releases/<버전>/`에 npm 패키지와 브라우저용 ESM 모듈, 공유 청크, 라이선스, SHA-256 목록을 생성합니다. 같은 버전의 기존 파일은 다른 내용으로 덮어쓰지 않습니다. ESM 파일은 공유 청크와 함께 전달합니다. 이 명령은 외부에 게시하지 않습니다.

게임은 고정한 npm 패키지의 Node 전용 `@slime/engine/renderers`에 esbuild와 게임별 진입점 및 로더를 제공합니다. 엔진은 필드·전투 배포 파일, Phaser 라이선스, 렌더링 치수와 해시를 기록합니다. 어댑터의 버전은 엔진 버전과 별도로 관리합니다. 검수용 게임 데이터는 독립 릴리스에 들어가지 않습니다.

## 배경음악

0.5.0부터 브라우저 화면이 열릴 때 플레이어를 한 번 생성하고 닫힐 때 해제합니다.
브라우저에서 재생할 수 있는 URL과 0~1의 음량을 전달합니다. 유효하지 않은 음량은 변경 전에 RangeError를 발생시킵니다.

```js
import {createMusicPlayer, MusicStatus} from '@slime/engine/audio';

const music = createMusicPlayer(status => {
  if (status === MusicStatus.blocked) console.info('사용자 입력을 기다립니다.');
});
music.update('/audio/field.mp3', 0.5);
// 화면 종료 시 music.dispose() 호출
```

같은 URL의 음량 변경은 재생 위치를 유지합니다. 음량 0과 숨겨진 탭에서는 일시 정지하고 빈 URL은 음원을 해제합니다.
상태는 idle, playing, blocked, error입니다. 자동재생이 차단되면 포인터·키 입력이나 재생 버튼의 music.resume() 호출로 재시도합니다.
음원 로드 오류는 다른 URL을 지정하거나 빈 URL로 해제한 뒤 다시 지정하여 복구합니다. dispose() 이후 호출은 무시합니다.
테스트에서는 두 번째와 세 번째 인자로 전용 HTMLAudioElement와 Document를 제공할 수 있습니다.

## 미로 연출

0.6.0부터 `@slime/engine/maze`의 `sampleMazeStage(stage, elapsedMs)`는 완료 이력과 현재 명령을 받아 미로 칸 좌표의 배우와 카메라 상태를 계산합니다. 경로에는 출발점 이후의 좌표를 넣습니다. 기준점, 경로 또는 선행 등장이 빠지면 오류로 중단합니다. `playMazeStage(stage, draw, complete)`는 현재 명령만 재생하며 대기 중에는 완료를 호출하지 않습니다. 화면 해제 시 반환된 취소 함수를 호출하세요.
