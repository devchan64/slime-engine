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
