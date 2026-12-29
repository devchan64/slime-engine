# 개체 방향과 셀 애니메이션

문서 버전: main

## 방향과 좌우 반전

[@slime/engine/actor](../src/actor/facing.ts)의 `screenFacing`은 월드 방향과 맵 회전(정수 0~3)을 검사한 뒤 시트 기본 방향을 그대로 반환한다. 기본값은 `down_left`이며 `down_right`도 받는다. 지원 범위를 벗어나면 오류가 발생한다.

`shouldMirrorActorSprite`는 아래 순번에 회전값을 더해 4로 나눈 나머지로 화면 방향을 정한다.

| 순번 | 월드 방향 | 회전 0에서 바라보는 쪽 |
|---|---|---|
| 0 | column_positive | 오른쪽 |
| 1 | row_positive | 왼쪽 |
| 2 | column_negative | 왼쪽 |
| 3 | row_negative | 오른쪽 |

결과가 0 또는 3이면 왼쪽 원본을 반전하고, 1 또는 2이면 오른쪽 원본을 반전한다. 월드 방향을 생략한 경우 `resolveActorSpriteMirror`는 사람이고 원본이 왼쪽일 때만 반전한다.

## 프레임과 접지점

[@slime/engine/animation](../src/animation/cellAnimation.ts)의 `validateCellAnimation`은 모든 동작에 동일한 방향 집합을 요구한다. 좌하 또는 우하 한 방향, 혹은 두 방향에 좌상·우상을 더한 네 방향을 지원한다. 시트 밖의 rect, 양의 정수가 아닌 durationMs, 유효하지 않은 클립 참조는 거부한다. 반복 클립은 한 주기가 지나면 처음으로 돌아가고 단발 클립은 같은 방향의 nextClipId로 이어지거나 마지막 프레임에 머문다.

[playActorSpriteFrame](../src/actor/actorSpriteEngine.ts)은 경과 시간(ms)과 선택한 클립으로 프레임을 찾아 텍스처와 원점을 적용하고 프레임을 반환한다. anchor는 해당 rect 왼쪽 위를 기준으로 한 픽셀 좌표다. 각 성분은 절댓값 16,777,216 이하의 유한수이며 소수와 셀 바깥 좌표도 허용한다.

`applyActorSpriteAnchor`는 너비 W, 높이 H에서 원점을 (x/W, y/H)로 설정한다. 좌우 반전 시 (1−x/W, y/H)를 적용한다. 호출자가 그림의 flipX와 같은 반전값을 전달한다. 예를 들어 100×80 셀의 (30, 60)은 반전 전 (0.3, 0.75), 반전 후 (0.7, 0.75)다. 양쪽 모두 같은 월드 좌표에 접지해야 한다.

저장소 루트에서 `npm ci` 후 `npm test`로 빌드와 테스트를 실행한다.

## 전투 신장과 전면 기준선

실전과 관전, 편집기는 `@slime/engine/battle`의 계산을 공유한다.
`battleBodyHeight`는 화면 기준 신장에 등록 백분율을 적용하고 미등록일 때만 체급을 쓴다.
`battleSheetScale`은 목표 신장을 시트의 신체 높이(px)로 나눈다. 기준이 없으면 준비 배율과 동작 보정을 사용한다. 유효하지 않은 신장이나 배율은 오류로 처리한다.

대치 시 `calculateBattleComposition`은 준비 자세의 앵커부터 전면까지 거리인 `frontDistance`를 시트 픽셀로 받는다. 0도 유효하다. 생략하면 반전 후 불투명 경계를 사용한다.
`placeBattleActors`의 `frontOffset`은 배율 적용 후 거리다. 두 전면선을 화면 중앙 양쪽에 배치하고 공격과 피격 중에는 새 프레임 폭으로 기준선을 다시 잡지 않는다. 단독 연출과 같은 진영 지원은 진영 안에서 구도를 맞추며 전면선을 반환하지 않는다.

## 상태가 있는 재생

`@slime/engine/animation`의 `new AnimationPlayer(animation, clipId)`는 시트 한 장의 재생 상태를 관리한다. 매 갱신에 `update(deltaMs)`로 지난 시간(ms)을 전달하고 `getState()`에서 현재 클립 ID, 클립 내부 경과 시간, 프레임, 완료·정지 여부와 배속을 읽는다. 단발 종료 시 마지막 프레임을 유지한다. 게임의 행동 우선순위와 다른 시트 선택은 호출자가 결정한다.

- `play(id)`는 같은 클립의 진행을 유지한다. `restart()`는 현재 클립을, `interrupt(id)`는 지정한 클립을 처음부터 시작한다. 교체와 재시작은 예약을 취소하고 정지와 배속 설정을 유지한다.
- `queue(id)`는 다음 경계에서 자동 연결·반복보다 먼저 등록 순으로 실행한다. 완료 상태에서는 즉시 시작한다. `clearQueue()`는 예약만 지운다.
- `pause()`와 `resume()` 사이의 갱신은 시간을 누적하지 않는다. `setSpeed(rate)`는 유한한 양수만 받는다. `seek(ms)`는 현재 클립 시작 기준으로 반복과 연결을 따라가며 예약을 비우고 과거 이벤트를 보내지 않는다. 미등록 ID, 음수나 유한하지 않은 시간, 안전 정수 상한을 넘는 재생 시간은 상태 변경 전에 거부한다.
- `for (const event of player.update(deltaMs))`로 통과한 마커와 단발 종료(`complete`), 반복 경계(`loop`)를 순서대로 읽는다. 최초 진입 마커는 첫 갱신에 포함한다. 반환한 이터레이터는 한 번만 소비한다. 이벤트가 필요 없으면 순회를 생략할 수 있다.

필드에서 `totalWalkingMilliseconds`는 정지를 제외한 이동 누적 시간(ms)을 전달한다. 시트별 반복은 각 클립의 실제 프레임 길이 합으로 계산한다. `movementElapsedMilliseconds`도 같은 누적 시간을 반환한다. 직선의 중간 칸에서는 멈추지 않는다. 출발과 도착, 회전·반전 지점은 구간 양끝 20% 안에서 가감속한다. 이미 감속 중인 종점에 새 이동이 도착하면 감속을 마친 뒤 이어간다.

`FieldMotion(segmentDuration, {walkingFps})`에서 한 칸에 정수 개의 프레임이 들어가면 자세가 유지되는 중간 구간의 속도를 낮추고 프레임 교체 전후에 변위를 보충한다. 선택 인자가 없으면 이 보정을 생략한다. 실제 발 관절이나 이미지 픽셀을 실시간으로 추적하지 않는다. 전투도 `walkingStops`와 `walkingProgress`를 같은 방식으로 적용한다.

`walkingContact(id, now)`는 이동 중인 셀의 중앙 시각을 기준으로 화면의 보정 벡터를 구한다. 셀 중앙 40%에서는 지면 이동을 상쇄하고 양끝에서 보정량을 0으로 줄인다. 회전 경계에서 1이 되는 `turnWeight`는 몸통 중심을 맞추는 데 사용한다. 이동 중이 아니거나 한 구간에 정수 프레임이 들어가지 않으면 값을 반환하지 않는다. 마지막 셀에서 경로가 연장되면 이미 시작한 감속과 회수 자세를 유지한다. 회전 후 첫 구간은 완료한 경로를 잘라내도 회전 여부를 기억한다. 호출자는 시트별 지지 자세에 맞춰 보정량을 제한하고 이미지 표시 원점에만 적용한다.

## 필드 이름표

`@slime/engine/actor`의 `placeActorNameplate(label, view, gap, bottomInset)`는 투영한 머리 중심 x, 머리 상단 y, 명패 width·height와 화면 left·right·top·bottom을 받는다. 머리와의 간격 gap과 하단 조작부 여백 bottomInset도 동일한 투영 단위로 환산한다. 이름표 간 겹침을 허용하며 화면 가장자리에서만 중심을 조정한다. 반환값은 중심 x, 반너비 halfWidth와 상단 top·하단 bottom이다. 머리가 화면 밖이거나 공간이 부족한 경우, 유한하지 않은 값, 양수가 아닌 크기, 음수 여백에는 null을 반환한다. 그리기 순서는 호출자가 정한다.
