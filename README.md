# @slime/engine

문서 버전: main

SLIME 게임과 개발 도구의 공용 ESM 및 Python 라이브러리입니다. 최초 이관 기준은 slime-frontend 21edfd4입니다. 라이선스는 [LICENSE](LICENSE)를 따릅니다.

[개체 방향과 셀 애니메이션](docs/actor-animation.md)
[엔진 모듈 경계와 호환성 검사](docs/module-boundaries.md)
[Python 게임 엔진의 책임과 호환성](docs/python-engine.md) · [데이터 기반 규칙 실행 경계](docs/python-engine.md#데이터-기반-규칙-실행-경계)
[렌더러 버전 통합 관리](docs/renderer-versions.md)
[1.1.x 전환 검토 기록](docs/renderer-unification-r1.md)

## Python 전투 이동 경로 읽기

[전투 경로](python/slime_engine/battle_routes.py)의 `occupied_cells`에는 호출자가 선별한 유닛을 전달합니다. 이동 후보가 사라지면 먼저 차단 칸과 `permits_unit_step`의 판정을 확인한 뒤 `battle_routes` 안의 `step_cost`에서 첫걸음 비용을 확인합니다.

이후 턴까지 탐색할 때는 `first_step_ap`와 `future_step_ap`를 함께 전달합니다. 이 모드에서 `limit`이나 `base_ap_budget`을 함께 지정하면 오류가 납니다. 경로를 순회할 때 검증이 실행되므로 [경로 테스트](python/tests/test_battle_routes.py)처럼 결과를 소비해 확인합니다.

```sh
PYTHONPATH=python python3 -m unittest discover -s python/tests -p test_battle_routes.py
```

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
| @slime/engine/story | 캐릭터 스토리 단계, 대사 진행, 책갈피, 자동 재생 대기 시간 |
| @slime/engine/maze | 미로 배우와 카메라 연출 |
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

배포 버전은 package.json에서 관리합니다. npm run build는 npm 잠금과 버전을 대조하고 FIELD_RENDERER_VERSION과 FIELD_SURFACE_VERSION의 공통 값을 생성합니다. 소비 저장소에서 생성한 tgz를 vendor에 넣고 npm install로 잠금 파일을 갱신합니다. npm 레지스트리 게시를 막기 위해 private 설정을 유지합니다.

## 0.2.0 연동

- `drawCityBuildingSprite`에는 게임에서 쓰는 Phaser 인스턴스와 Scene을 넘깁니다. 마지막 인자인 마커 생성 함수를 생략하면 출입구 표시를 만들지 않습니다.
- `FieldMotion` 생성자에 한 칸 이동 시간과 걷기 한 주기 시간을 밀리초로 넘깁니다. `sync`에는 확정된 이동만 전달합니다. 이동 허용 여부와 요청 간격은 호출자가 결정합니다.
- `createBoardActorAnimation`은 재생 FPS를 명시적으로 받습니다. 배경 색상과 캐릭터 원본 방향 등 콘텐츠 설정도 게임에서 결정합니다.

## 0.3.0 전투 재생

`prepareBattlePlayback`에 프레임 길이와 확정된 타격 결과를 넘깁니다. 시간 단위는 밀리초입니다. 배치 대기가 끝나기 전에는 이전 클립 시각을 -1로 유지하고, 이후 `advanceBattlePlayback`이 반환하는 시계와 반응 상태를 다음 프레임에 전달합니다. 추가 시각 효과용 `visualOnly` 마커에는 피해량을 복제하지 않습니다.

`sampleBattleCombatant`로 각 전투자의 위치와 재생 상태를 계산하고 `renderBattleSceneFrame`에 같은 그림자 레이어를 전달합니다. Phaser 장면, 텍스처, 시트별 배율과 번역은 소비자가 제공합니다. `BattleResultOverlay`는 번역된 표시 요소와 체력 문구를 만드는 콜백을 받습니다. 장면 종료 시 `clear()`로 남은 표시 객체를 해제합니다. 실제 캔버스 분석과 결과 표시는 브라우저에서 실행합니다.

## 독립 릴리스와 워크플로 배포

Node.js 22에서 `npm ci` 후 `npm run release`를 실행합니다. 테스트가 통과하면 `releases/<버전>/`에 npm 패키지와 브라우저용 ESM 모듈, 공유 청크, 라이선스, SHA-256 목록을 생성합니다. 같은 버전의 기존 파일은 다른 내용으로 덮어쓰지 않습니다. ESM 파일은 공유 청크와 함께 전달합니다. 이 명령은 외부에 게시하지 않습니다.

게임은 고정한 npm 패키지의 Node 전용 `@slime/engine/renderers`에 esbuild와 게임별 진입점 및 로더를 제공합니다. 엔진은 필드·전투 배포 파일, Phaser 라이선스, 렌더링 치수와 해시를 기록합니다. 1.1.0부터 필드·마을·전투·표면은 엔진과 동일한 패키지 버전을 사용합니다. 다른 번호를 요청한 빌드는 파일 생성 전에 중단합니다. 검수용 게임 데이터는 독립 릴리스에 들어가지 않습니다.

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

## 캐릭터 스토리

`@slime/engine/story`의 `createCharacterStory({openingSceneId, endingSceneId, endingImage, legacyReleaseEnd})`로 작품별 도구를 만듭니다. 마지막 두 필드는 선택 사항입니다.
`present(step, playerId, completing, away)`는 현재 단계의 책갈피 키, 선택 순서, 조사 기록 순서와 마무리 표시 여부를 반환합니다. 위치를 벗어나면 선택지를 숨깁니다. `outsideStoryRegion`은 맵 ID와 허용 셀의 열·행을 대조합니다.
명시된 `releaseEnd`가 장면 ID보다 우선하며 실제 마지막 장면을 마칠 때만 전용 그림을 반환합니다. 그림이 없으면 호출자가 기본 화면을 표시합니다.
`scheduleStoryAdvance(step, ready, fieldCue, submit)`는 준비된 동작을 durationMs 밀리초 뒤에 한 번 전달합니다. 기본값은 500ms이고 필드 연출은 0ms입니다. 동작이 없거나 준비 전이면 예약하지 않습니다. 화면을 떠날 때 반환된 취소 함수를 호출합니다.

## 대사 재생

0.7.0부터 `@slime/engine/story`에서 화면과 독립적으로 대사를 진행합니다.
`openReading(key, {memory, storage})`에 사용자와 장면 요청을 구별하는 키를 전달합니다.
`memory`는 current 필드를 가진 참조이고 `storage`는 저장 키와 저장소를 반환하는 open 함수를 받습니다. 둘 다 선택 사항입니다.
`restore()`는 메모리를 먼저 읽고 일치하는 기록이 없으면 저장소를 조회합니다. 읽기 실패 시 0을 반환합니다.
`save(page)`는 0부터 시작하는 정수 위치를 기록하며 저장소 쓰기가 실패해도 메모리 기록은 유지합니다.
`readingFrame(turns, page)`의 nextPage가 null이면 대사가 끝나 원래 장면으로 진행할 수 있습니다.
`readingDelayMs(line, speed)`는 기본 1800ms와 UTF-16 코드 단위당 85ms를 더해 양수 배속으로 나눕니다. 잘못된 저장 위치와 배속은 RangeError로 거부합니다.

0.7.1부터 `ReadingPlayback.forScope(previous, scope)`에 이전 재생기와 연출 구간 키를 전달합니다. 같은 키이면 자동 재생 여부와 배속(1, 1.5, 2배)을 유지합니다. 키가 바뀌면 수동 1배로 시작하고 undefined를 전달하면 구간을 종료합니다. 타이머와 문장 위치는 공유하지 않습니다.

0.7.2에서는 `openReading`의 선택 항목인 `playback`에 ReadingPlayback을 전달하면 문장 위치와 자동 재생 여부, 배속을 한 기록으로 저장합니다. 화면을 만들기 전에 restore()를 호출하고 문장이나 설정이 바뀔 때 save(page)를 호출하세요. 요청 키와 구간이 일치하고 설정이 유효할 때만 재생 설정을 복원합니다. 타이머 경과 시간은 저장하지 않습니다.

### 전투 순번 배치

`@slime/engine/battle/turnPlaquePlacement`의 `resolveTurnPlaquePosition`은 기존 인자 뒤에 보이는 몸체 목록과 소유자 키를 선택적으로 받습니다. 몸체는 이동을 반영한 투영 좌표의 중심 x, 반폭 halfWidth, 위·아래 경계 top과 bottom, 유닛별 key를 사용합니다. 모든 길이는 같은 좌표계의 유한한 값이며 pixel은 화면 1px의 투영 길이입니다. 순번의 하단 Y는 유지하고 다른 몸체·순번·차단 표시를 피한 중심 X를 반환합니다. 몸체를 생략하면 기존 순번·차단 표시만 검사합니다. 화면 가장자리 보정은 포함하지 않습니다.

비행형 몬스터는 resolveAirShadowSettings에 필드 프로필을 전달하면 전투용 체급 높이 대비 지름과 중심 불투명도를 반환한다. 등록 폭의 두 배를 지면 그라데이션의 외경으로 사용하며 중심은 지면 앵커다. 지상형이나 미등록 입력은 null을 반환하고 잘못된 비행형 치수는 예외를 발생시킨다.

## 빌보드 접지와 카메라 회전

`resolveFieldSceneryPlacement`는 소속 타일의 화면 중심(px)과 타일 너비·높이(px), 시계 방향 90도 단위의 `rotation`을 받습니다. 반환값의 `position`은 회전 전 논리 앵커(열·행)이며 `screen`은 그리기에 사용할 화면 좌표입니다. `drawFieldSceneryObject`에는 이 `screen`과 같은 시점·타일 치수를 전달합니다.

`kind: 'decoration'`, `billboardAnchorMode: 'tile-intersection'`, `shadowCoordinateVersion: 2`인 장식의 회전 중심은 점유 영역 중심에서 `shadowOffsetColumn`, `shadowOffsetRow`만큼 이동한 지점입니다. 단위는 칸입니다. 지면과 함께 이 지점을 회전하고 이미지 하단과의 화면 간격은 기본 시점과 같게 유지합니다. 그림자를 꺼도 장식 위치는 같습니다. 그림자 외곽은 접지 중심을 기준으로 이미지와 같은 화면 방향을 유지합니다. 회전한 지면에서 다른 높이와 맵 밖에 걸친 부분은 잘립니다. 이전 좌표 버전과 건물은 기존 앵커 규칙을 따릅니다.

## 필드 절벽 윤곽

공통 필드 렌더러는 높이 차가 2단 이상인 모서리에 셀 좌표와 방향에 따라 고정된 굴곡과 명암을 그린다. 굴곡은 타일 높이의 9.5% 이내이며 높은 턱의 볼록하거나 오목한 꼭짓점은 한쪽 셀 쪽으로 최대 0.22칸 이동한다. 윗면과 벽은 같은 변위를 사용한다. 높은 측벽은 회전된 격자 좌표를 기준으로 세 칸에 질감 한 장을 이어 그리고 아래쪽 밝기를 주변광의 78%까지 낮춘다. 한 단 턱에서 네 칸 중 한 칸만 높거나 낮은 모서리는 그 칸 쪽으로 0.10칸 옮긴다. 지도 경계와 교량 상판은 고정한다. 평평한 한 단 턱은 지면 질감을 측면까지 이어 아래로 갈수록 짙게 음영을 주고 윗면에 화면 1px, 불투명도 23%의 선을 그린다. 이동 및 선택 좌표는 유지한다.

### 전경이 여러 겹인 전투판

`updateFieldActorOcclusion(scene, {limitStackedAlpha: true})`는 배우와 실제로 겹쳐 흐려진 전경과 그 타일의 면을 대상으로 한다. 월드 좌표의 경계 사각형이 겹친 수를 자기 자신까지 포함해 n으로 두고 각 면의 기본 알파에 `1 - (1 - FIELD_OCCLUSION_ALPHA) ** (1 / n)`을 곱한 값으로 상한을 정한다. 일반 알파 합성에서 한 겹의 가림보다 진해지지 않는다. 경계 사각형은 투명 여백도 포함하므로 실제 교집합보다 넓게 흐려질 수 있다. 기본값은 비활성이다. 이동·시점 변경 뒤에도 매 프레임 기본 알파에서 다시 계산하며 지형 경계선은 보정한 면의 감쇠율을 따른다.

### 전투 이동 범위 색상

`@slime/engine/battle/movementReserve`의 `movementReserveColors(cells, key)`는 타일 좌표를 화면과 같은 키로 변환해 24비트 RGB 값을 반환한다. `apReserve`는 공격·방어 비용 확보(both), 공격 비용 확보(attack), 추가 소모에 따라 달라짐(conditional), 공격 비용 부족(low)을 구분한다. `maxReachableSteps`가 지정된 중단 경로, 미지원 판정, 기존 전투는 색상표에서 제외한다. 경로와 위험 표시는 호출자가 그 위에 별도로 그린다.

### 필드 가림 관찰

`updateFieldActorOcclusion(scene, {onActorOccluded})`는 선택 콜백에 직접 겹친 전경 객체와 인물 객체를 순서대로 전달합니다. 한 전경이 여러 인물을 가리면 각 쌍마다 한 번 호출합니다. 같은 타일이라 함께 흐려진 면은 직접 겹친 경우에만 보고합니다. 콜백은 장면을 변경하지 않아야 하며 예외가 발생하면 해당 프레임의 갱신이 중단됩니다.

### 장면 배치와 지면 합성

1.1.63부터 다음 경로를 `@slime/engine/` 아래에서 가져온다. 좌표는 투영된 월드 좌표이며 셀은 column과 row로 구분한다.

- `camera/storyFraming`과 `camera/followShot`은 인물의 발과 키를 기준으로 화면 중심과 배율을 계산한다. 빈 시작 대형이나 양수가 아닌 뷰 크기에서는 시작 구도를 반환하지 않는다.
- `actor/routeSample`은 양수인 전체 소요 시간과 경과 시간(ms)에서 현재 칸·다음 칸·진행률을 구한다. `actor/storyFollowers`는 통행 콜백이 허용한 칸과 직전 대형을 사용한다. `actor/fieldRouteFootprints`는 길이가 0인 구간을 건너뛰며 각도 보정은 라디안이다. `animation/idlePhase`는 비어 있지 않은 ID와 양의 정수 주기에서 재생 시차를 구한다.
- `town/townDisplay`, `town/labelPicking`, `actor/labelPlacement`, `battle/labelSpacing`은 건물 표시와 명패 배치·판정을 제공한다. 볼록 윤곽의 테두리는 선택 영역에서 제외하며 두 이름 사이 여백은 CSS 픽셀로 받는다.
- `field/tileConnections`는 북·동·남·서 순서의 연결 비트를 반환한다. `field/fieldTransitions`와 `field/roadBlend`는 이웃 재질과 마스크를 합성한다. `field/groundDecals`는 타일 내부의 정규화된 위치와 도 단위 회전으로 합성한다. 텍스처 누락·범위 오류는 예외로 알린다. 재질 선택과 통행 조건은 호출자가 제공한다.

같은 열 축을 따라 이어지는 정적 장식은 위 조건에서 `alignToColumn: true`를 지정할 수 있습니다. 90°·270°에서는 접지 중심을 기준으로 본체와 앵커의 화면 좌우를 반전하고 그림자 장축도 함께 전환합니다. 0°·180°에는 원본 방향을 사용합니다. 점유 칸과 논리 앵커는 유지합니다. 배치·깊이·그리기 호출에 같은 장식 레코드와 회전을 전달하세요.

곡선 지물은 `drawTerrainShadowLayers(scene, position, tileCenter, layers, depth, options)`로 접지 그림자를 그릴 수 있습니다. 소속 칸 좌표, 그 칸의 투영 중심(px), 같은 화면 좌표계의 볼록 다각형 조각과 알파, 본체 깊이를 전달합니다. `options.shadowSurface`는 필수이며 투영 시점과 타일 크기를 본체와 맞춥니다. 동일 고도에서만 표시하고 본체 깊이 아래로 제한합니다. 빈 배열과 그림자 비활성화는 null을 반환합니다. 본체 제거 시 반환 객체의 `destroy()`를 호출합니다.

열 방향으로 연속된 장식에는 어댑터가 `columnJoins.start` 또는 `columnJoins.end`를 지정할 수 있다. 값은 그림자 중심 기준 월드 열 단위의 부호 있는 접합 위치다. 기본 둥근 사각형에서 지정한 끝의 모든 농도층을 해당 단면에 맞추고 열린 끝은 기존 감쇠를 유지한다. 지형 클리핑은 접합 후 적용한다.
