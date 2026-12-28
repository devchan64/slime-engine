# Python 게임 엔진의 책임과 호환성

문서 버전: main

Python 엔진은 호출자가 제공한 맵과 규칙 데이터로 이동·전투·성장 등의 결과를 계산한다. 호출자가 판정에 필요한 입력을 제공한다. 표준 라이브러리만 사용하며 서버, 화면, 카탈로그, 저장소를 불러오지 않는다. 기존 ESM 엔진은 화면 좌표와 렌더링을 관리한다. 두 패키지는 독립적으로 버전을 올린다.

| 계산 | 엔진이 결정하는 결과 | 게임이 결정하는 정책 |
|---|---|---|
| 좌표와 방향 | 열·행 거리, 네 논리 방향, 정사각형 점유 셀 | 체급 해석, 생존과 점유 여부, 스프라이트 선택 |
| 지형 | 교량 직선 구간과 상판 높이, 인접 이동과 높이 차 | 통행 가능 셀과 차단 간선, 적용하는 지형 버전 |
| 경로 | 균일 비용 최단 경로와 가중 경로의 탐색 순서 | 지형별 비용, 이동 한도, 대상 우선순위와 실제 AP 차감 |
| 시야 | 경계 안 이웃과 차폐 칸까지의 가시 영역 | 시야 반경, 닫힌 문과 벽, 이전에 탐색한 영역 |
| 직선 이동 | 지정 방향으로 경계와 통행 조건을 만족하는 마지막 칸 | 밀치기 방향의 기준 대상, 체급별 최대 거리, 점유 판정 |
| 비율 | 정수 곱셈과 단위 변환, 내림과 반올림 | 적용할 수치와 배율, 결과 단위와 반올림 방식 |
| 제작 | 재료 수량과 슬롯 기여도를 반영한 분수 품질 | 레시피, 재고 검증, 등급 점수와 레벨 기준 |
| 시간 회복 | 기한 내 경과한 분과 다음 정산 시작 시각 | 접속·활동 기한, 회복량과 상한 도달 시 잔여 시간 처리 |
| 전투 | 배치 후보 검증과 추첨, 명중 피해, 재현 가능한 추첨 | 전투 시작 시드 생성, 공격력·방어력·장비, 결과 저장과 보상 |

`costs.scale_amount`는 10,000을 100%로 보고 배율 적용 후 내림한다. `units_per_point`는 결과 한 단위에 들어가는 원본 단위 수다. 생략하면 1이고 0 이하이면 `ValueError`가 발생한다. 예를 들어 0.01점 단위의 1398에 150%를 적용해 정수 점수로 바꾸면 `scale_amount(1398, 15000, units_per_point=100)`은 20이다. 원본 단위로 반올림하는 `costs.scale_amount_nearest`는 중간값에서 더 큰 정수를 택한다. 두 계산은 부동소수점을 거치지 않는다.

셀 좌표는 0부터 시작하는 정수 column과 row를 사용한다. 거리는 가로와 세로 이동 횟수의 합이다. 방향은 큰 변화 축을 따르며 동률에서는 열을 우선한다. 같은 칸에서는 이전 방향을 유지한다. 교량 양 끝은 지면이고 중간 셀에는 교량을 따라 진입한다. 화면 회전은 논리 방향을 바꾸지 않는다.

`terrain.permits_elevation_change`는 경계와 인접성을 확인한 두 셀에 적용한다. 원본 교량이 있는 지도는 `height_at=surface_height`로 상판을 먼저 읽고 지면 고도표가 없으면 0을 사용한다. 교량을 반영한 고도표는 `height_at=grid_height`로 직접 읽으며 표가 없으면 `KeyError`가 발생한다. `use_ramps=False`이면 높이 차가 한 단계 이내일 때만 통과한다. `True`이면 평지는 통과하고 높이가 다르면 양방향 경사로가 필요하다. `coordinates_only=True`이면 끝점의 추가 속성을 무시한다.

`cardinal_step`은 직교로 한 칸 떨어진 두 위치에서만 방향 벡터를 반환한다. `advance_straight`는 이 벡터와 이동 횟수를 받고 경계 안에서만 통행 함수를 호출한다. 대각선이나 정지 벡터는 거부한다. `visible_region`은 좌표 쌍과 인접 칸을 제공하는 함수를 받아 이동 횟수로 시야를 계산한다. 차폐 칸은 보이지만 다음 탐색의 출발점이 되지 않는다.

경로를 미리 보거나 AI가 후보를 평가할 때는 난수 카운터를 소모하지 않는다. 실행 시 피해와 이동은 별개의 카운터를 사용한다. 호출자는 전투 상태와 함께 그 카운터를 저장하고 실패 시 함께 되돌린다.

## 데이터 기반 규칙 실행 경계

호출자는 어떤 맵과 규칙 버전을 사용할지 정하고, 필요한 데이터와 현재 상태를 전달한다. 엔진은 전달받은 조건을 검사하고 규칙을 실행한다. 서버는 요청 권한을 확인하고 실행 결과를 저장한다. 편집기와 미리보기도 같은 입력으로 같은 판정을 얻을 수 있어야 한다.

예를 들어 2열 1행의 평지에서 (0, 0)에서 (1, 0)으로 이동한다고 하자. 좌표의 단위는 셀이며 원점은 왼쪽 위다. 다음은 현재 `terrain.permits_field_step`의 동작이다.

| 목적지 통행 가능 | 두 칸 사이 차단 간선 | 결과 |
|---|---|---|
| 예 | 없음 | 허용 |
| 예 | 있음 | 거부 |
| 아니요 | 없음 | 거부 |

판정 함수는 맵 이름을 알 필요가 없다. 통행 가능 칸과 차단 간선, 고도 및 교량 데이터로 인접 이동을 검사한다. 출발 칸의 점유 때문에 이탈을 막지 않는다. 서버는 거부 결과를 명령 오류로 바꾸고 이동 비용과 위치를 확정하지 않는다.

### 변경 전 검토 기준

- 같은 실행 방식에서 타일 목록, 레벨 구간, 효과 계수만 달라지면 호출자가 입력을 교체할 수 있어야 한다. 엔진은 단위, 허용 범위, 누락·중복·모순을 검증한다.
- 새로운 이동 방식이나 효과 합성 순서처럼 실행 절차가 달라지면 엔진의 동작과 경계값을 문서화한다. 게임별 식별자 분기나 저장소 접근을 추가하지 않는다.
- 기본값이 있는 공개 함수는 인자 생략과 명시적인 빈 입력을 구별한다. 이전 호출의 결과와 오류를 고정한 뒤 새 입력을 검증한다. 조회와 미리보기는 실제 상태와 난수 카운터를 바꾸지 않는다.

### 1.58.0 전투 액션 판정

서버는 액션별 해금 조건과 장비, 선택 대상, AP 차감, 상태 저장을 담당한다. `battle_actions`는 미리보기·자동 선택·실행에서 공유하는 순수 판정을 제공한다. 셀은 정수 열과 행을 담은 `column`, `row` 사전이다. 입력은 변경하지 않는다.

- `action_power(base, levels_since_unlock, growth, cap)`는 기준점 단위로 해금 후 레벨마다 증가량을 더하고 선택적인 상한을 적용한다. 음수 레벨 차이는 ValueError다.
- `adjacent_cells`는 경계 검사 전 오른쪽부터 시계 방향으로 네 칸을 돌려준다. `perpendicular_pair`는 두 칸이 모두 원점에 인접하면서 서로 다른 축에 있는지 검사한다.
- `clear_line`은 거리가 양의 정수 reach와 같은 가로·세로 경로만 허용한다. 중간 칸은 점유 좌표 집합으로 검사하며 목표 칸의 점유는 허용한다. 모든 간선에 게임이 제공한 통행 함수를 적용한다.
- `reacts_to_attack`은 예약한 공격자 ID와 인접 여부를, `reacts_to_entry`는 적대 관계와 진입 칸 일치를 검사한다. 서버는 생존과 장비를 검사하고 자발적인 이동 직후에만 진입 판정을 호출한다. 예약 소모와 이동 중지는 서버가 처리한다.
- `combat.resolve_hit_damage`의 선택 인자 `guard_reduction_basis_points`는 방어력 차감 뒤 남은 피해에 (10000 − 감소율) / 10000을 곱해 내리고 최소 피해를 보장한다. 0~10000 범위 밖이거나 기존 불리언 방어가 동시에 켜져 있으면 ValueError다. 생략하면 기존 나눗셈 방어를 유지한다.

### 1.57.0 호위 이동 후보와 대형 진입 조건

`escort.interception_step`은 대형 밖에서 이동 상한으로 대형에 닿는 적에 한해 `can_enter(적, 상한)`을 호출한다. 거짓이면 접근 경로를 찾기 전에 제외한다. 생략하면 기존 격자 거리 판정을 유지한다. 호출자가 이동 상한과 실제 지형·점유·비용에 따른 진입 가능 여부를 제공한다.

두 이동 함수의 `order`는 허용된 후보를 비교할 튜플을 반환한다. 작은 튜플이 먼저다. 이동 비용은 1 AP당 10,000 단위다.

| 함수 | 후보 | 기본 비교 순서 | 동률 처리 |
|---|---|---|---|
| `guard_step` | `GuardRoute`의 도착 칸, 경로, 위협 수, 비용 | 위협 수, 비용, 걸음 수 | 도착 행, 열, 첫 칸 |
| `interception_step` | `Interception`의 적, 선제 이동 여부, 비용, 대상 순위, 첫 칸 | 대형 안 우선, 비용, 대상 순위 | 입력 순서 |

### 1.56.0 전투 후보 비교 순서

`targeting`의 다음 함수에는 비교 튜플을 반환하는 `order`를 전달할 수 있다. 작은 튜플이 먼저다. 생략하면 기존 비교 순서를 사용한다. 호출자는 후보나 전투 상태를 변경하지 않는 함수를 제공한다.

| 함수 | order 입력 | 동률 처리 |
|---|---|---|
| `preferred_target` | 대상, 사거리 안 여부, 격자 거리 | 기존 `priority`를 적용한 뒤 입력 순서 |
| `preferred_attack` | 공격 후보, 실제 피격자의 체력 초과 여부 | 입력 순서 |
| `preferred_recovery` | 회복 후보, `restored`로 계산한 실제 회복량 | 입력 순서 |
| `preferred_skill_target` | 스킬 대상 후보 | 입력 순서 |

공격 피해가 피격자의 체력과 같으면 초과 여부는 거짓이다. 회복량은 후보당 한 번 계산한다. 아래 개별 함수의 선택 순서는 `order`를 생략한 경우다.

### 1.55.0 경로별 사거리

`best_approach`의 `ranges`에는 기존 거리 구간 목록 또는 경로를 받아 허용 거리 구간을 돌려주는 함수를 전달할 수 있다. 함수는 검토하는 각 경로에서 한 번 호출된다. 경로에는 출발 칸을 제외한 이동 칸이 담긴다. 제자리 후보의 경로는 비어 있다. 빈 구간은 해당 경로에서 행동할 수 없다는 뜻이다. 이동 비용을 뺀 뒤 어떤 행동이 가능한지는 호출자가 결정한다.

### 1.54.0 장기 접근과 도달 범위

`battle_routes`에 현재 잔액 `first_step_ap`와 이후 턴에 한 칸에 쓸 수 있는 상한 `future_step_ap`를 함께 주면 첫 칸은 즉시 결제할 수 있어야 한다. 이후 칸은 남은 초기 잔액과 이후 상한 중 큰 값으로 기본 비용을 낼 수 있어야 한다. 확정 추가 비용도 초기 잔액에서 차감한다. 회복 정책 해석은 호출자가 맡는다. 이 방식은 단일 이동의 `limit`, `base_ap_budget`과 함께 쓸 수 없다.

`reachable_steps(board, path, balance)`는 비용표가 있는 전장에서 확률 추첨 없이 도달 가능한 최대 걸음 수를 반환한다. 기본 비용을 내고 진입한 뒤 추가 비용으로 음수 잔액이 되어도 해당 칸까지는 도달한다.

### 1.53.0 턴 회복

`costs.recover_action_points(balance, maximum, penalty, recovery_basis_points=..., carry_over=...)`는 최대치에 회복률(0~10000 정수, 10000은 100%)을 곱해 내린 뒤 페널티를 차감한다. 회복량은 음수가 되지 않는다. 이월이 참이면 음수를 포함한 현재 잔액에 더하고, 거짓이면 0에서 시작한다. 결과는 최대치를 넘지 않는다. 저장 버전 해석과 페널티 소모는 호출자가 담당한다. 기존 `recovered_ap`는 호환용으로 유지한다.

### 1.52.0 최대 행동력

`maximum_ap`의 `gain_per_point`와 `minimum_ap`는 호출자가 지정하는 0 이상의 정수다. 기존 호출은 각각 1과 0을 사용한다.

### 1.51.0 정책 입력

- 성장 단가와 누적 합에 같은 `curve`를 전달한다. `GrowthCurve.LINEAR`는 단계 번호를 비용으로 쓰며 기본값 `QUADRATIC`은 기존 제곱식과 단계 번호 중 큰 값을 쓴다. 두 경우 모두 양의 정수 제수를 받는다.
- 탐색 거리는 0레벨의 `baseRange`에 레벨과 `rangePerLevel`의 곱을 더하고 `maximumRange`에서 제한한다. 두 새 값은 0 이상 정수이며 생략하면 각각 1이다.
- `threatened_allies`의 `priority`는 후보별 비교 튜플을 반환한다. 생략하면 체력 비율 오름차순과 위협 수 내림차순을 사용한다. 동점은 ID로 판정한다.
- `read_terrain_costs(required_base_ap=None)`은 타일별 양의 정수 AP를 허용한다. 생략하면 기존 1 AP 검사를 유지한다. `battle_routes`의 `base_ap_budget`은 걸음 수 한도 대신 기본 비용 합을 제한한다. 여러 턴에 걸친 접근은 `first_step_ap`로 첫 칸만 제한한다. 추가 비용은 실제 추첨 후 다음 이동을 중단시킬 수 있다.

### 1.50.0 지형 정책 입력

`read_terrain_costs`에 `blocked_tiles`를 생략하면 기존 차단 목록과 대조한다. 빈 집합은 모든 지형의 통행을 허용하는 별도 정책이고, `None`은 원장의 불리언 `walkable`을 따른다. 어느 경우든 차단 행은 FP와 AP가 모두 null이어야 한다. 통행 행은 두 비용을 모두 검증한다. 반환값의 `blocked_tiles`를 야외 판정에 전달한다.

전투 범례를 바꿀 때는 같은 매핑의 값들을 `battle_tiles`에 주고 매핑 자체를 `battle_cost_surface`의 `codes`로 전달한다. 필수 타일 누락은 비용표를 읽을 때 거부한다. 기존 교량 상판 코드는 road이며 전투 기본 비용은 이전 저장 전투와 같은 1 AP다. `field_blocked_cells`와 `resolve_field_obstacles`는 지면에서 상판을 연 뒤 `occupied` 좌표를 차단한다.

### 1.49.0 기준 검토 대상

아래는 당시의 검토 기록이다. 지형과 정책 입력은 위 버전별 계약을 따른다.

| 영역 | 유지할 실행 기능 | 분리 여부를 확인할 데이터 |
|---|---|---|
| 지형·경로 | 인접성, 고도, 교량, 차단 간선, 경로 비용 계산 | `terrain.FIELD_BLOCKED_TILES`, `battlefield.MOVEMENT_TILES`, 기본 AP 제한 |
| 성장·탐색 | 누적 비용, 구간 검색, 확률과 위험도 계산 | `costs.growth_cost`의 곡선 선택, `field_encounter.exploration_range`의 기본 거리 |
| 전투·호위 | 피해 계산, 후보 비교, 이동 예측 | 대상 우선순위, 장비·스킬별 계수와 식별자 |
| 제작·회복·체력 | 슬롯별 가중 평균, 경과 시간, 정밀도 변환 | 레시피, 등급표, 회복 기한, 저장 필드와 버전은 호출자가 관리 |

## Python 라이브러리 배포

`python/slime_engine/`이 Python 구현의 유일한 원본이다. 서버의 게임별 판정, 저장과 재시도는 서버에서 관리한다. 공통 계산을 변경하면 `python/slime_engine/__init__.py`의 버전을 올린다. 배포한 버전의 파일은 교체하지 않는다. 호환 기능 추가는 부 버전, 호환 수정은 패치 버전을 올린다.

저장소 루트에서 다음 명령으로 검증한다. ESM과 Python은 `contracts/grid.json`의 방향과 교량 사례를 함께 사용한다.

```sh
npm test
python3 -m venv .venv
.venv/bin/python -m pip install 'setuptools>=68' wheel
.venv/bin/python python/build_wheel.py
```

Python 3.10 이상과 venv가 필요하다. 빌드 도구를 준비한 뒤에는 외부 인덱스 없이 Wheel을 만들고 빈 환경에 설치해 테스트한다. 하위 패키지를 포함한 전체 Python 파일의 경로와 내용을 원본과 대조한다. 출력은 `python/dist/`에 저장한다. 소비 저장소의 `vendor/`에는 검증한 Wheel, SHA256SUMS, 독립 실행 도구 `engine_distribution.py`를 함께 반영하고 이전 버전 파일은 제거한다. 각 소비자의 requirements.txt에 해당 파일을 지정한다. 일반 Python 소비자는 Wheel을 pip로 설치한다. 엔진 저장소와 서버 저장소는 각각 독립적으로 테스트할 수 있다.

소비 저장소 루트에서 설치 전에 `python3 -I -S -B vendor/engine_distribution.py requirements.txt`로 파일명과 체크섬, 설치 경로를 확인한다. 설치 목록이 하위 디렉터리에 있으면 그 경로를 지정한다. Linux 가상환경에서 일반 설치 후 같은 명령을 해당 환경의 Python으로 실행하며 `--repair`를 붙이면 같은 버전의 손상·누락 소스만 로컬 Wheel에서 한 번 재설치한다. 추가 소스나 중복 설치 기록은 자동 삭제하지 않는다. 실패 시 0이 아닌 코드로 종료하며 설치 실패 후에는 환경을 재검사해야 한다. 이 도구는 Wheel과 별도로 배포한다.

Python 1.10부터 소비자 저장소 루트에서 실행 환경의 `python -m slime_engine.verify_install vendor`로 설치본을 검사한다. 배포본과 같은 버전의 Wheel 한 개, 체크섬, 설치 위치와 모든 Python 소스가 일치하면 종료 코드 0을 반환한다. 실패하면 원인을 출력하고 0이 아닌 코드로 종료한다. 설치 상태나 DB를 변경하지 않는다. 이 검사는 신뢰하는 배포본과 로컬 설치본의 차이를 찾는 용도다.

## Python 1.2의 지도 계산

`layout_regions`는 지역별 connections의 target과 direction을 읽는다. 동서 연결은 행을, 남북 연결은 열을 공유한다. 연결 순서로 그룹 대표를 정하고 같은 단계의 대표 이름을 정렬한다. 기준 지역은 서버가 선택한다. 누락된 연결 대상, 단절, 방향 충돌, 좌표 중복은 ValueError로 보고한다.

`geometry.rotated_square_fits_cell(offset_x, offset_y, side, degrees)`는 한 칸을 1로 두고 왼쪽 위에서 잰 중심 좌표와 변 길이, 중심 회전각(도)을 받는다. 경계 접촉은 허용하고 삼각함수 계산값에 별도 오차 보정을 하지 않는다. 변 길이가 0 이하이거나 유한하지 않은 입력이 있으면 거짓이다.

`layout.adjacent_to_side(origin, width, height, cell, direction)`는 왼쪽 위 셀과 정수 너비·높이로 정한 직사각형을 사용한다. 지정한 동서남북 변 바로 바깥에 붙은 셀만 참이다. 모서리 대각선, 미등록 방향, 양수가 아닌 크기는 거짓이다. 맵 경계와 통행 여부는 호출부에서 검사한다.

`board_cells(columns, rows)`는 (0, 0)부터 보드를 행 우선으로 순회한다. 열이나 행이 0 이하면 빈 순회가 된다.
`center_row_edge(origin, width, height)`는 왼쪽 위 원점을 고정하고 중앙 열에서 위아래 절반이 만나는 두 셀을 위쪽부터 좌표 쌍으로 반환한다. 양의 홀수 너비와 양의 짝수 높이가 아니면 `ValueError`를 낸다. 경계 밖 좌표도 보존하며 통행 차단 여부는 호출부가 정한다.

`rectangle_cells`는 고정 원점의 직사각형을 열 우선으로 나열한다. `square_cells`는 유닛 전용으로 경계에서 원점을 당긴다. `cells_in_range`는 장애물과 관계없이 거리 구간 안의 보드 좌표를 행 우선으로 반환한다. `connects_ramp`는 경사로 양방향을 확인하며 좌표만 비교하는 필드와 전체 셀을 비교하는 전투를 구분한다.

## Python 1.3의 편성 계산

`find_placement`는 호출자가 지정한 유닛 순서와 후보 순서를 따라 중복 없는 첫 배치를 찾는다. 후속 유닛이 들어갈 수 없으면 앞선 선택을 되돌린다. 해가 없으면 None을 반환하고 빈 편성은 빈 튜플로 성공한다. 서버는 체급과 진영별 후보를 정하고 전체 배치에 성공한 뒤 위치를 기록한다. `blocked_anchors`는 같은 점유 영역 계산을 받아 차단된 기준점을 행 우선으로 반환한다.

## Python 1.4의 비용과 피해 예측

`forecast_step`과 `forecast_path`는 기본 비용과 추가 비용의 최소·최대·기대값을 계산한다. weighted는 기대값의 10,000배이며 표시할 때만 나눈다. `roll_extra_cost`는 0 이상 10,000 미만의 정수를 반환하는 함수를 받아 실제 추첨값과 추가 비용을 반환한다. 확률이 0이면 추첨값은 None이고 확률이 100%면 한 번 추첨한다. 잔액과 추첨 순번의 저장은 소비자가 담당한다.

`costs.charge_step(balance, rule, draw)`는 기본 비용이 부족하면 추첨 없이 None을 반환한다. 성공하면 총비용, 차감 후 잔액, 추첨값, 추가 비용을 StepCharge로 반환한다. 추가 비용으로 잔액이 음수가 될 수 있다. `battle_routes.battle_step_charge(board, pos, balance, draw=...)`는 목적지 규칙을 사용하고, 추첨 상태가 없는 이전 전투는 draw=None으로 고정 1 AP를 적용한다. 잔액 저장과 추첨 상태 변경은 호출자가 담당한다.

`costs.recovered_ap(balance, maximum, penalty, policy=...)`는 정책 2에서 최대치의 절반을 내림한 뒤 페널티를 빼고, 0 이상의 회복량만 현재 잔액에 더한다. 최대치를 초과하지 않으며 음수 잔액도 이월한다. 그 외 정책은 최대치에서 페널티를 뺀 값과 0 중 큰 쪽을 사용한다.

최소 비용은 실제로 가능한 가장 낮은 정산액이다. 기본 비용이 2이고 추가 비용 3이 확정이라면 최소·최대 비용은 모두 5이며 `weighted`는 50,000이다. 기본 비용만 따로 표시하려면 각 규칙의 `baseCost`를 합산한다.

`damage_risk`는 각각 1부터 양의 상한까지 균등한 독립 피해의 합을 분석한다. 고정 피해 모드는 각 상한을 그대로 쓴다. 기대 피해와 체력 이상 피해를 입을 확률은 분수로 반환한다. 공격 대상 선택과 장비·스킬 적용은 서버에서 결정한다.

## 같은 출발점에서 여러 목적지 조회

`routes.make_route_finder(start, surface, max_steps=None, can_step=None)`는 목적지를 받는 탐색기를 반환한다. 출발점은 경계 안의 통행 가능한 정수 좌표여야 한다. 걸음 제한은 0 이상의 정수이며 마지막 걸음도 포함한다. 잘못된 시작점이나 제한은 생성 시 `ValueError`로 거부한다.

탐색은 위·왼쪽·오른쪽·아래 순서로 진행한다. `can_step(출발 셀, 도착 셀)`로 방향별 이동을 제한할 수 있다. 반환 경로는 출발점을 제외하고 목적지를 포함한다. 제자리는 빈 목록, 도달할 수 없는 목적지는 `None`이다. 탐색기는 방문 이력을 보존하므로 장애물이나 통행 조건이 바뀌면 새로 만든다.

## Python 1.5의 경로 선택

`terrain_costs.read_terrain_costs(data, field_tiles=...)`는 목적지 기준 이동 원장에서 버전과 타일별 FP·AP 사본을 반환한다. 전투 타일과 전달한 야외 타일이 모두 필요하다. 중복 ID, 통행 설정 불일치, 정수가 아닌 비용, 0~10,000 밖의 확률은 거부한다. 차단 타일은 두 비용 모두 null, 통행 타일은 기본 FP가 양수이고 기본 AP가 1이어야 한다.

`terrain_costs.field_tile_at(terrain, rows, codes, position)`은 야외 교량 내부만 도로로 읽는다. `terrain_costs.battle_cost_surface(raw, version, rules)`는 상판을 반영한 뒤 사용 타일의 AP 비용을 전투별로 복사하며 비용이 null인 칸을 행 우선으로 차단한다.

`battle_routes.occupied_cells(board, obstacles, units)`는 지정한 장애물과 유닛의 점유 칸을 합친다. 이동자와 제외할 유닛은 호출자가 걸러낸다. 같은 집합을 `battle_routes.battle_routes(board, actor, blocked)`와 `battle_routes.advance_unit(board, actor, direction, steps, blocked)`에 전달하면 자발적 이동과 강제 이동이 같은 지형·체급 제한을 적용한다. 강제 이동은 비용표를 읽지 않는다.

경로의 limit은 걸음 수다. 기대 비용과 보수적 최대 비용은 모두 1 AP당 10,000 단위로 비교하며 저장 비용표가 없는 전투는 한 칸당 1 AP로 탐색한다. 비용표가 있으면 `battle_routes.forecast_route(board, path)`와 `battle_routes.cost_at(board, pos)`가 같은 목적지 규칙을 읽는다. 최소·최대 비용은 AP 단위이며 기대 비용은 10,000배 정수다. 추첨과 잔액 변경은 호출자가 담당한다.

`targeting.in_attack_range(unit, origin, target)`는 원점과 대상의 열·행만 비교하며 최소·최대 사거리를 포함한다. `targeting.preferred_target(actor, targets)`는 생존한 적 목록에서 사거리 안의 가장 가까운 적을 우선한다. 모두 벗어나면 가장 가까운 후보를 반환한다. 동률이면 입력 순서를 유지하며 priority를 지정하면 그 값이 작은 후보가 먼저다. 빈 목록은 ValueError를 발생시킨다.

`costs.follow_up_availability(balance, minimum, maximum, action_cost)`는 AP 단위의 잔액이 최대 이동 비용과 행동 비용을 감당하면 GUARANTEED, 최소 이동 비용에서만 가능하면 CONDITIONAL, 그 외에는 UNAVAILABLE을 반환한다.

`weighted_routes`는 비용이 높아도 걸음 수가 적은 후보를 계속 탐색한다. `first_arrivals`는 이 결과에서 출발점을 제외하고 각 목적지에 처음 도착한 경로를 한 번씩 반환한다. `path_cells`는 경로의 좌표 쌍을 이동 순서대로 복사한다.

`best_approach`는 비용순 경로, 반복 조회할 수 있는 대상과 거리 구간, 위치와 우선순위를 읽는 함수를 받는다. 최소 비용이 같을 때만 대상 우선순위를 비교한다. 성공하면 비용·우선순위·첫 이동 칸·대상을 반환한다. 이미 사거리 안이면 첫 칸이 None이고 접근할 수 없으면 반환값이 None이다. 실제 비용 정책과 우선순위 기준은 서버가 정한다.

## Python 1.6의 방향 판정

`dominant_facing`은 열·행 변화량을 받아 더 많이 이동한 축의 방향을 반환한다. 두 값의 절댓값이 같으면 prefer_columns로 우선 축을 정한다. 정지 시 None을 반환하며 `facing_toward`는 이전 방향을 유지한다. `matches_direction`은 월드맵 연결이 지정한 동서남북 방향과 일치하는지 확인한다. 대각선과 같은 좌표는 허용하지 않으며 알 수 없는 방향은 KeyError로 거부한다.

## Python 1.7의 지도 경계

`edge_position`은 동서 경계의 행 또는 남북 경계의 열을 받아 좌표 쌍으로 변환한다. center는 해당 길이를 2로 나눈 몫이다. 범위 밖 입력은 자동으로 보정하지 않고 `on_edge`로 별도 검증한다. 모르는 방향은 좌표 생성에서는 KeyError, 경계 검사에서는 False다. 서로 반대인 방향 쌍은 `OPPOSITE_DIRECTION`으로 조회한다.

## Python 1.11의 교량 검증

`terrain.is_bridge_span(start, end, require_deck=...)`은 (열, 행) 정수 쌍 두 개를 받아 셀을 생성하지 않고 직선 구간을 판정한다. 같은 점과 대각선은 항상 거부한다. 인접한 두 칸은 `require_deck=False`일 때만 허용한다. 호출자가 맵 경계를 확인한 뒤 `enumerate_bridge_cells`로 양 끝을 포함한 셀을 얻는다.

`terrain.field_elevations(data)`는 이동 버전 2 야외 맵의 필수 고도표를 원본 크기에 맞춰 검사하고 독립된 정수 행을 반환한다. 모든 행이 ASCII 숫자 문자열이거나 모든 행이 0~20 정수 목록이어야 한다. 혼합 행, 배열 속 숫자 문자열, 폐기된 계단·경사로 연결은 `ElevationGridError`로 거부한다. 개별 편집 값은 `terrain.is_map_elevation(value)`로 검사한다. 이전 버전과 전투필드에는 호출자가 해당 형식에 맞는 변환을 선택한다.

`terrain.elevation_grid(data, columns, rows)`는 양의 정수 크기에 맞춰 `elevations`를 독립된 정수 행으로 복사한다. 문자열 행은 한 글자가 한 칸이며 목록 행은 정수나 정수 문자열을 받는다. 키를 생략한 평지는 0으로 채운다. 명시한 null, 불리언, 실수, 크기 불일치는 `ElevationGridError`로 거부한다. 교량 구간처럼 일부만 검사할 때는 `validate_elevation_shape(heights, columns, rows)`로 크기를 확인하고 `elevation_value(value)`로 해당 칸만 읽는다.

`terrain.validate_bridge_clearance(ground_height, deck_height, endpoint=...)`는 지면과 상판의 정수 고도를 비교한다. 양 끝에서는 차이가 한 단계 이내여야 하며, 중간 칸에서는 지면이 상판보다 낮아야 한다. 통과하면 `None`을 반환하고 위반하면 `ValueError`를 발생시킨다. 높이 격자의 형식, 교량 ID와 좌표의 중복은 호출자가 검사한다.

## Python 1.14의 통행 영역

`field.tower_cells(objects)`가 반환한 결계탑 원점은 지면과 교량 판정 후 차단한다. `field.tower_start(tower, walkable)`는 아래·오른쪽·위·왼쪽 순으로 첫 통행 칸을 반환하고 모두 막히면 None을 반환한다. `field.object_obstacles(obj, properties)`와 `field.field_blocked_edges(objects, properties)`는 텍스처 공용 속성을 우선한다. 이미 속성을 적용한 목록은 경계 계산 시 properties를 생략할 수 있다. 3×2 배치물의 가운데 두 칸 사이만 양방향으로 막으려면 반환한 경계를 `terrain.reachable_cells`의 `blocked_edges`로 전달한다.

`terrain.permits_field_step(terrain, start, end, walkable=..., blocked_edges=...)`는 두 위치의 column·row만 사용한다. 경계 안에서 상하좌우로 한 칸 이동할 때 목적지가 통행 집합에 있어야 한다. 양방향 차단 경계와 교량 옆면은 통과할 수 없다. 버전 1과 버전 생략 시 높이가 다르면 경사로가 필요하고 버전 2는 한 단계 차이까지 허용한다. 미등록 버전은 거부하며 손상된 높이표의 읽기 오류를 전파한다.

`terrain.reachable_cells(start, columns, rows, blocked, elevations=...)`는 시작점에서 상하좌우로 이동할 수 있는 모든 칸을 시작점 포함 (열, 행) 쌍의 집합으로 반환한다. 차단된 칸은 제외하며, 인접한 두 칸의 높이 차가 한 단계 이하여야 한다. 높이 차가 큰 변 옆의 칸도 다른 방향에서 우회해 들어갈 수 있다. 고도표를 생략하면 평지로 처리한다.

시작점이 경계를 벗어나거나 차단되면 `ValueError`가 발생한다. 호출자는 고도표의 행·열과 정수 값을 검증하고 건물·장식 등의 점유를 차단 집합에 반영한다. 출구 연결과 고립된 공간의 허용 여부는 편집기가 판단한다.

## Python 1.15의 빌보드 접지

`billboard.contact_offsets(properties)`는 점유 원점에서 이미지 아랫변 중심까지의 (열, 행) 이동량을 타일 단위로 반환한다. `tile-intersection`은 수동 이동 전의 교차점도 첫 항목으로 반환한다. 점유 폭과 높이를 생략하면 각각 한 칸이다. `tile-bottom-center`는 아랫변 중심만 반환한다. 두 방식 모두 유한한 `anchorX`, `anchorY`가 필요하며 누락 시 `KeyError`가 발생한다. 그 밖의 방식은 빈 튜플을 반환한다.

`billboard.contact_cells((column, row), properties)`는 이 점들이 닿는 칸의 집합을 반환한다. 반정수 경계에서 10⁻⁸칸 이내이면 양쪽을 포함하고 교차점에서는 네 칸을 포함한다. 맵 밖 좌표도 유지한다. 호출자는 기본 점유 직사각형과 합쳐 경계와 고도를 확인한다. 이동 차단에는 기본 점유 영역만 사용한다.

## Python 1.16의 빌보드 표시와 이동 차단

`billboard.display_record(obj, shared)`는 원본 위에 공용 속성을 덮어쓴 얕은 사본을 반환한다. 차단 설정이 양쪽에 없으면 기본값은 False다. 공용 앵커 방식이 `tile-intersection` 또는 `tile-bottom-center`일 때만 공용 `anchorY`로 표시 방향을 결정한다. 0.5 미만은 `top`, 그 외는 `bottom`이고 값이 빠지면 `KeyError`가 발생한다. 다른 방식은 기존 방향을 유지한다.

`billboard.blocked_cells(obj, properties)`는 차단이 설정된 경우 원본 오브젝트의 위치에서 유효 속성의 폭과 높이만큼 열 우선으로 칸을 생성한다. 속성이 이미 적용된 레코드는 두 번째 인자를 생략한다. 차단하지 않으면 위치와 크기를 읽지 않는다. 호출자는 차단 여부와 크기를 검증하고 맵별 통로 규칙을 적용한다.

## Python 1.17의 전투필드 배치

`battlefield.validate_obstacle_links(data, blocked)`는 명시적 전장의 원본 배치와 지형 차단 칸을 대조한다. 장애물마다 원점을 포함한 좌표 목록이 필요하고 차단 칸마다 장애물이 정확히 하나여야 한다. 잘못된 역할과 좌표, 중복, 누락은 `ValueError`로 알린다. 등록 속성이 필요한 점유 범위와 이동 차단 속성은 발행 단계에서 검사한다.

여러 배치를 검수할 때는 전장마다 `battlefield.ObstacleCoverage()`를 만든다. 유효한 좌표 집합을 `add(cells)`에 전달하면 기존 배치와 겹치는 칸을 반환하고 새 칸까지 기록한다. `missing(blocked)`는 아직 표시가 없는 차단 칸을 반환한다. 원본 좌표 한 쌍의 형식은 `battlefield.is_blocked_cell(cell)`로 확인할 수 있다.

`battlefield.placement_issue(obj, footprint, blocked, blocks_movement=...)`는 한 오브젝트의 배치 오류를 `PlacementIssue`로 반환하며 정상이면 `None`을 반환한다. 점유 영역과 차단 영역은 (열, 행) 쌍의 집합이다. 역할을 생략하면 통행 장식으로 본다. 통행 장식은 차단 칸을 소유하거나 덮을 수 없다. 장애물의 `blockedCells`는 원점을 포함하고 중복 없이 실제 점유 영역과 차단 영역 양쪽에 속해야 한다. 직사각형 전체를 차단할 필요는 없다.

호출자는 등록 정보와 좌표 범위를 검사하고 차단 칸의 소유권이 배치 사이에서 중복되거나 누락되지 않았는지 확인한다. `battlefield.opposing_spawns(allies, enemies, columns, rows)`는 두 진영의 좌표 집합이 겹치지 않고 180도 회전 대칭인지 판정한다. 후보 수, 중복 및 지형 통행 조건은 호출자가 검사한다.

## Python 1.18의 전투필드 지형 읽기

`battlefield.explicit_blocked_cells(terrain, columns, rows)`는 명시적 장애물 전투필드의 문자열 행에서 차단 칸을 (열, 행) 집합으로 반환한다. 이 형식의 차단 코드는 `b r t x y k`다. 잘못된 크기, 행 길이, 물 또는 미등록 코드는 `ValueError`로 거부한다. 빈 집합은 지형에 차단 칸이 없다는 뜻이다. 장애물에 적힌 좌표와 별도로 계산해야 통행 칸에 연결된 장애물과 표시가 누락된 차단 칸을 찾을 수 있다.

`battlefield.terrain_cells(rows)`는 각 행을 왼쪽부터 읽어 (열, 행, 타일)을 반환한다. 실제 전투는 교량을 반영한 타일 행을 순회하고 서버의 이동 비용으로 통행을 판정한다. 야외 지도와 이전 전투의 지형 코드를 명시적 장애물 형식으로 재해석하지 않는다.

## Python 1.19의 명시적 전투필드 검사

`battlefield.validate_explicit_field(data)`는 명시적 전장의 격자, 지면 외형, 스폰 후보를 차례로 검사하고 격자 검사와 같은 결과를 반환한다. 실패하면 첫 오류를 `ValueError`로 알린다. 배치물 점유는 별도로 검사한다.

`battlefield.explicit_movement_grid(data)`는 같은 검사 후 정수 고도표 사본을 네 번째 결과로 반환한다. 팔레트처럼 장애물 연결을 고도보다 먼저 검사하는 경우 `check_links=True`를 사용한다.

`units.footprint(unit, position, board)`는 소형·중형은 한 칸, 대형·초대형은 2×2칸을 반환한다. 체급이 없으면 거인은 대형, 나머지는 중형이다. 미등록 체급은 전투에서 거부하고 `units.battle_unit_cells`는 기존 표시 호환을 위해 한 칸으로 읽는다.

`spawn.spawn_positions(source)`는 진영별 좌표 목록을 전투 위치로 복사한다. `spawn.plan_formation(board, units)`은 큰 체급부터 현재 위치와 후보를 순서대로 검사한다. 전장 밖 기준점과 체급이 들어갈 수 없는 전장은 제외한다. 입력을 바꾸지 않고 전원 배치가 가능하면 유닛과 위치 쌍의 목록을, 불가능하면 None을 반환한다.

`battlefield.movement_surface(data)`는 저장 전투용 tiles, bridges, elevations 사본을 만든다. 과거 수면과 상판 없는 짧은 교량도 지원한다. 크기 불일치와 범위 밖 교량은 거부한다. 크기를 포함한 전장에 `battlefield.permits_battle_step(board, start, end)`를 적용하면 상하좌우 한 칸의 경계·교량·고도를 검사한다. 버전 생략과 버전 2는 한 단계까지 허용하며 다른 버전은 높이가 다르면 경사로가 필요하다. 비용과 유닛 점유는 호출자가 검사한다.

`battlefield.validate_ground_overrides(data, columns, rows)`는 생략 가능한 `groundOverrides` 목록에서 빈 문자열이 아닌 `textureKey`와 격자 안의 중복 없는 정수 좌표 `position`을 확인한다. 두 함수 모두 `allowed_textures`를 지정하면 해당 집합에 있는 외형만 허용한다.

`battlefield.explicit_grid(data)`는 원본 문서의 크기, 명시적 장애물 배치 방식, 교량 금지, 지형 코드를 순서대로 확인한다. 결과는 열 수, 행 수, 차단 칸 집합이다. 이 값을 `battlefield.validate_spawns(data, *grid)`에 전달하면 진영마다 네 개 이상의 서로 다른 정수 좌표가 있는지, 경계 안에서 양 진영이 겹치지 않고 180도 대칭이며 차단 칸을 피하는지 확인한다.

위반 시 두 함수는 `ValueError`를 발생시킨다. 후보 순서는 유지하며 추첨하지 않는다. 좌표 쌍이 이미 위치 객체로 변환된 저장 전투에는 이 문서 검사를 적용하지 않는다.

## Python 1.24의 도시 격자

`city.city_grid(data)`는 양의 정수인 `columns`와 `rows`, 그 크기에 맞는 문자열 행 목록 `terrainRows`를 읽는다. `city.TERRAIN_CODES`에 없는 코드는 `ValueError`로 거부한다. 반환값은 왼쪽 위를 (0, 0)으로 한 지형 차단 칸 집합과 정수 고도표 사본이다. 물·얕은 물·깊은 물·바위(`w h q b`)를 차단한다. 건물과 장식 점유는 호출자가 추가한다. 코드표를 JSON으로 보낼 때는 `dict(city.TERRAIN_CODES)`로 복사한다.

`city.city_elevations(data)`는 도시 고도표만 읽는다. 생략하거나 null인 고도표는 0으로 채우고, 명시한 고도표는 0~20 정수 배열만 허용한다. 크기나 값이 잘못되면 `ElevationGridError`가 발생한다. 도시 편집기의 최소 크기, 시설과 출구 규칙은 별도로 검사한다.

## Python 1.25의 전투 지형과 야외 교량

`battlefield.MOVEMENT_TILES`는 전투 지형 문자에 대응하는 이동 비용 원장의 타일 ID다. `battlefield.PALETTE_OVERRIDES`는 야외 범례에 덧씌우는 전투 편집용 이름이다. 예를 들어 `t`의 외형은 `thicket`, 이동 비용은 `wall`이다. 이전 전투의 수면 코드는 유지하며 명시적 장애물 전장에서는 허용하지 않는다.

`terrain.field_blocked_cells(terrain, tile_rows, codes)`는 원본 차단 좌표와 타일 차단을 합쳐 교량 양 끝을 제외한 상판만 연다. 지면 원본은 유지한다. 크기가 다르면 `ValueError`, 등록되지 않은 문자는 `KeyError`를 낸다. 별도 편집 범례는 `blocked_tiles`로 지정한다. 빌보드 점유는 결과에 추가한다.

`terrain.bridge_deck_positions(bridge)`는 검증된 직선 교량의 상판 좌표를 시작점 순서로 반환한다. `terrain.reachable_cells(..., elevations=heights, bridges=bridges)`에 같은 교량을 넘기면 상판 고도와 옆면 진입 제한을 적용한다. 상판 좌표에 추가된 장식의 차단은 유지한다.

## Python 1.26의 야외 교량 검증

`bridges.validate_field_bridges(surface)`는 원본의 `bridges`가 비어 있거나 생략되면 바로 반환한다. 교량이 있으면 지면 고도표와 크기를 확인한 뒤 ID 중복, 정수 좌표와 경계, 직선 구간, 상판 높이(1~20), 진입점을 포함한 점유 중복을 검사한다. 양 끝의 지면은 상판과 한 단계 이내여야 하고 중간 지면은 상판보다 낮아야 한다. 첫 오류에 `ValueError`를 발생시키며 원본을 변경하지 않는다.

원본과 편집 후보는 각각 검사한다. 재질과 등록 ID 형식은 발행자가 확인한다. 양 끝만 기록한 조우 자료에는 `bridges.validate_bridge_bounds(start, end, columns, rows)`와 `terrain.is_bridge_span`을 사용한다. 이전 전투의 교량에는 야외 원본 검사를 적용하지 않는다.

## Python 1.35의 호위 판정

`targeting.intercepting_guard(units, target, battlefield)`는 공격 가능한 대상의 `protectedById`와 호위자의 `protectingId`가 서로를 가리키면 생존한 같은 진영의 호위자를 찾는다. `guard_adjacent`는 두 기준 칸이 상하좌우로 붙어 있고 고도 차가 1 이하인지 검사한다. 조건을 만족하면 원래 호위자 객체를, 아니면 `None`을 반환한다. 호출자는 유효한 좌표와 고도표를 제공하고 연결 해제와 방어 배율을 결정한다. 사거리와 거리별 위력은 원래 대상 기준으로 계산한다.

## Python 1.36의 명중 피해와 추첨 범위

`combat.resolve_hit_damage`는 기본적으로 정수 공격력과 방어력을 받는다. 공격 원본이 0.01점 단위이면 `attack_units_per_point=100`을 지정한다. 단위 수가 0 이하이면 ValueError가 발생한다. 공격과 방어 비율은 각각 1만분율이며 생략하면 100%다. 방어 배수를 먼저 곱하고, 공격과 방어를 각각 정수로 내린 뒤 차감한다. 방어 태세 적용 후에도 최소 피해를 보장한다. 스킬별 원본 값과 비율, 호위 배수는 호출자가 선택한다.

`combat.damage_bounds(maximum, randomized)`는 양의 피해 상한을 받아 추첨할 때는 1부터 상한까지, 고정일 때는 상한 하나만 반환한다. 미리보기와 `simulation.damage_roll`은 같은 범위를 사용하고 실제 추첨만 시드와 순번을 읽는다.

## Python 1.37의 전투 체력

`health.HealthState(current_hundredths, maximum_hp)`는 실제 체력이 0 이하이면 `depleted`, 정수 최대 HP 이상이면 `full`로 판정한다. 1.99 HP는 전투 화면에 2로 표시돼도 최대 2 HP에 미달한다.

`health.stored_health(199, 2)`는 저장할 정수 HP 1과 잔여분 99를 반환한다. 최대치 초과분은 버린다. 현재 값은 0 이상의 정수, 최대 HP는 양의 정수여야 하며 불리언 등 잘못된 값은 `ValueError`로 거부한다. 이전 저장 형식의 유지 여부와 정밀도 버전은 호출자가 관리한다.

`health.battle_health(140)`은 실제 1.40 HP를 표시값 2와 오프셋 60으로 나눈다. `health.exact_health(2, 60)`은 140을 반환한다. 이전 전투에서 오프셋이 없으면 0으로 읽으며 표시 HP가 0이면 잔여 오프셋과 관계없이 쓰러진 상태다.

`damage_loss`는 정수 피해를 현재 체력까지 제한한다. `effective_recovery`는 정수 최대 HP를 넘는 회복분을 제외한다. 현재 체력과 요청 회복량, 두 함수의 반환값은 0.01 HP 단위다. 호출자는 음수가 아닌 값과 최대치 이내의 현재 체력을 제공한다. 저장 형식 검증, 흡수 비율 선택, 전투 기록 변경은 호출자가 담당한다.

## Python 1.38의 회복 행동 선택

`health.health_ratio(450, 9)`는 실제 4.50 HP를 최대 9 HP로 나눈 분수 1/2을 반환한다. 최대 HP는 양의 정수여야 하며 0이면 ZeroDivisionError가 발생한다.

`targeting.preferred_recovery`에는 사용 가능한 (스킬 ID, 스킬, 대상) 후보와 스킬·대상의 실제 회복량을 계산하는 `restored` 함수를 전달한다. 회복량이 큰 후보를 우선하고 동률이면 AP 비용, 대상 ID, 스킬 ID 오름차순으로 고른다. 모두 같으면 첫 후보를 유지하고 빈 입력에는 `None`을 반환한다. 호출자가 사거리, 진영, 행동 가능 여부와 회복을 시작할 체력 기준을 결정한다.

## Python 1.39의 공격 행동과 스킬 대상 선택

`targeting.preferred_attack`은 실행 가능한 `AttackOption`의 정수 피해 상한과 실제 피격자의 0.01 HP 단위 체력을 비교한다. 체력을 넘지 않는 최대 피해를 우선한다. 모두 초과하면 피해량을 제외하고 비교한다. 동률은 AP 비용과 행동 ID 오름차순으로 풀고, 두 값도 같으면 첫 후보를 반환한다. 예를 들어 4.99 HP에 4와 5의 피해가 가능하면 4를 선택한다.

`targeting.preferred_skill_target`은 `SkillTarget`의 우선순위 값, 격자 거리, 대상 ID가 작은 순서로 원래 유닛을 선택한다. 호출자가 후보를 선별하며 아군에게는 체력 비율, 적에게는 기본값 0을 지정할 수 있다. 두 함수는 빈 입력에 `None`을 반환하며 AP와 난수 상태를 변경하지 않는다.

## Python 1.40의 호위 이동

`escort.attacks_in_range`는 사거리 양 끝을 포함한다. `threat_count`는 적마다 (적, 공격 목록) 한 쌍을 받고 기본 공격과 스킬이 겹쳐도 한 번만 센다. 공격 항목은 (최소 거리, 최대 거리, 스킬 또는 기본 공격을 뜻하는 None)이다.

`guard_step`은 최대 비용순으로 정렬한 `battle_routes` 경로와 이동에 쓸 정수 AP를 받는다. 기본 순서에서는 보호 대상에 인접할 수 있는 목적지 중 위협이 적은 곳을 우선한다. `interception_step`은 기본적으로 대형 안의 적을 우선하며 선제 이동은 아군 대형 안에서 적과 거리가 줄어들 때만 허용한다. 두 함수는 첫 칸 또는 `None`을 반환한다. 호출자가 사용 가능한 공격 목록, 보호·방어용 AP, 대형 거리와 적의 이동 범위를 결정한다.

## Python 1.41의 호위 위험 비교

`escort.guard_risks`는 적별로 직접 공격과 대신 받는 공격의 정수 피해 상한을 `DamageCaps`로 받는다. 공격할 수 없으면 0을 전달한다. 보호 전에는 직접 공격만, 보호 중에는 적별로 두 상한 중 큰 값만 계산한다. 호위자의 현재 체력은 0.01 HP 단위다. 각 결과에는 기대 피해와 전투 불능 확률이 분수로 담긴다. 계산 중 난수는 소비하지 않는다.

`escort.threatened_allies`는 이미 보호받는 아군과 위협받지 않는 아군을 제외한다. 현재 체력 비율이 낮고, 위협하는 적이 많고, ID가 작은 순서로 아군과 평가값을 반환한다. 교대와 보호의 허용 기준은 호출자가 결정한다.

## Python 1.42의 필드 안전지대와 배치

`field_spawn.in_safe_zone`은 출발점과의 맨해튼 거리가 안전 반경 이내인 기준 칸을 판정한다. `overlaps_safe_zone`은 체급과 맵 경계를 반영한 점유 칸 전체를 확인한다. `spawn_candidates`에는 예약·점유 칸을 제외한 좌표를 전달한다. 배치 반경 안에서 안전지대와 겹치지 않는 좌표를 입력 순서대로 반환한다.

`roam_destination`은 배회 회차에 맞춰 상·우·하·좌의 시작 방향을 돌린다. 허용 칸과 점유 집합, 통행 함수, 배회 반경과 안전지대를 검사해 첫 목적지 또는 `None`을 반환한다. 서버가 추첨 순서와 이동 시각을 정하고 회차, 위치, 점유 상태를 갱신한다.

## Python 1.43의 필드 조우와 정찰

`field_encounter.within_field_range`는 기준 칸 사이의 맨해튼 거리를 판정하며 같은 칸과 반경 경계를 포함한다. `nearest_aggressor`에는 참가 가능한 (몬스터, 선공 반경) 쌍을 전달한다. 각자의 반경 안에 있는 개체 중 거리와 ID 오름차순으로 첫 개체를 반환한다. 후보가 없으면 `None`이다.

`scouting_range`는 레벨 조건을 충족하는 최대 칸 수를, `scouting_chance`는 거리 감점과 반복 시도 보너스를 적용한 정수 백분율을 구한다. `count_band`는 오름차순 하한표에서 양 끝을 포함하는 수량 구간을 반환하며 마지막 상한은 `None`이다. 사용 가능한 사거리나 수량 하한이 없으면 ValueError가 발생한다. 정책 값과 시도 횟수 제공, 추첨과 비용 차감은 호출자가 맡는다.

## Python 1.44의 성장 비용과 필드 위험도

`costs.scale_amount_up`은 정수에 분자와 양의 분모로 지정한 배율을 적용한 뒤 올림한다. 분모가 0 이하이면 `ValueError`가 발생한다. 단가별로 올리는 수수료와 합산 후 올리는 대체 비용은 호출자가 수량을 곱하는 시점으로 구분한다.

`costs.relative_rates`는 항목별 개수를 전체 평균으로 나눈 비율에 기준 배율을 곱하고 반올림한 뒤 최솟값과 최댓값 사이로 제한한다. 정확히 절반이면 올린다. 총합이 0이면 각 항목에 기준 배율을 반환하고 빈 입력은 빈 사전으로 유지한다.

`production.production_quality`는 슬롯별로 `MaterialScore(quantity, quality)`의 정수 또는 분수 점수를 수량에 따라 평균한 뒤, 각 평균에 `QualitySlot.weight`를 적용해 전체 가중 평균을 `Fraction`으로 반환한다. 슬롯의 총수량이 0 이하면 `ValueError`가 발생한다. 슬롯이 없거나 전체 기여도가 0이면 `None`이다. 예를 들어 평균 3/2과 7/4에 기여도 2와 1을 적용하면 품질은 19/12다.

`recovery.recovery_window(start, now, deadline=...)`는 같은 기준의 유한한 초 단위 시각을 받는다. 현재 시각과 선택 기한 중 이른 쪽까지 온전히 지난 분을 `minutes`로, 그 분만큼 시작 시각을 옮긴 값을 `settled_at`으로 반환한다. 시작 전이나 1분 미만이면 0분과 원래 시작 시각을 돌려준다. 예를 들어 시작이 0.25초이고 현재가 119초이면 1분을 정산하고 60.25초부터 이어간다.

`costs.attribute_limit`은 기준 능력치에서 달라진 양을 정수 단위로 받고 점당 증가분을 곱한 뒤 내림해 기본 한도에 더한다. 예를 들어 0.01점 단위에서 1.20점에 기본 HP 5와 점당 HP 5를 적용하면 11이다. 가방 용량처럼 기준이 1점이면 호출자가 100을 빼서 전달한다.

`costs.maximum_ap`는 능력치 합계에 점당 증가분을 곱한 뒤 내림해 기본 AP에 더하고, 장비 총중량(g)을 AP당 무게로 나눈 몫을 뺀다. 마지막에 최소 AP를 보장한다. 장비 중복 제거와 기본 AP 결정은 호출자가 맡는다. 두 함수의 점당 단위 수와 AP당 무게는 양수여야 하며 위반하면 `ValueError`가 발생한다.

`costs.growth_cost`는 성장 횟수에 1을 더한 다음 단계와 그 제곱을 양의 제수로 나눈 몫 중 큰 쪽을 반환한다. 음수나 불리언 횟수는 ValueError로 거부한다. `cumulative_growth_cost`는 기준치 대비 성장 단계가 0 이하면 0을 반환한다. 양수이면 각 단계에서 버린 나머지의 반복 주기를 이용해 개별 비용의 합을 구한다.

`field_encounter.exploration_range`와 `exploration_chance`는 사용 가능한 레벨과 정책에서 탐색 거리와 성공률 상한을 적용한다. `risk_grade`는 적과 아군의 전력 비율을 정수로 비교하며 경계와 같은 값은 상위 구간에 넣는다. 아군 전력이 없으면 적 전력 유무에 따라 최고 위험 또는 미상을 반환한다. 호출자가 등급 이름과 경계, 전력에 포함할 참가자를 정한다.
