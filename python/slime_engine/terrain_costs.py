"""같은 지형 원장에서 야외 FP와 전투 AP 비용을 읽고 목적지 타일을 해석한다."""

from collections.abc import Iterable, Mapping, Sequence, Set
from copy import deepcopy
from typing import NamedTuple

from .battlefield import MOVEMENT_TILES, ROAD, TILES, movement_surface, terrain_cells
from .costs import BASE_COST, BASIS_POINTS, BATTLE_STEP_AP, CHANCE, EXTRA_COST
from .geometry import point
from .terrain import FIELD_BLOCKED_TILES, find_bridge_surface

VERSION = "version"
ROLL_TARGET = "rollTarget"
DESTINATION_TILE = "destination_tile"
COST_ROWS = "rows"
TILE_ID = "tileId"
WALKABLE = "walkable"
FP = "fp"
AP = "ap"


class TerrainCosts(NamedTuple):
    version: int
    fp: dict[str, dict | None]
    ap: dict[str, dict | None]

    @property
    def blocked_tiles(self) -> frozenset[str]:
        """통행과 비용 검사를 모두 통과한 행에서 지면 차단 목록을 만든다."""
        return frozenset(tile for tile, rule in self.fp.items() if rule is None)


def _read_rule(row: dict, resource: str, *, fixed_base: int | None = None) -> dict | None:
    tile = row[TILE_ID]
    if resource not in row:
        raise ValueError(f"{tile}의 {resource} 비용이 없습니다.")
    rule = row[resource]
    if not row[WALKABLE]:
        if rule is not None:
            raise ValueError(f"차단 타일 {tile}에 {resource} 비용이 있습니다.")
        return None
    if not isinstance(rule, dict) or any(type(rule.get(key)) is not int for key in (BASE_COST, EXTRA_COST, CHANCE)):
        raise ValueError(f"{tile}의 {resource} 비용과 확률은 정수여야 합니다.")
    if rule[BASE_COST] < 1 or rule[EXTRA_COST] < 0 or not 0 <= rule[CHANCE] <= BASIS_POINTS:
        raise ValueError(f"{tile}의 {resource} 비용 또는 확률이 범위를 벗어났습니다.")
    if fixed_base is not None and rule[BASE_COST] != fixed_base:
        raise ValueError(f"{tile}의 전투 기본 이동 비용은 {fixed_base} AP여야 합니다.")
    return deepcopy(rule)


def read_terrain_costs(
    data: dict, *, field_tiles: Iterable[str] = (),
    battle_tiles: Iterable[str] = MOVEMENT_TILES.values(),
    blocked_tiles: Set[str] | None = FIELD_BLOCKED_TILES,
    required_base_ap: int | None = BATTLE_STEP_AP,
) -> TerrainCosts:
    """차단 목록을 생략하면 기존 지형과 대조한다. None이면 원장의 통행 플래그를 기준으로 삼는다."""

    if required_base_ap is not None and (type(required_base_ap) is not int or required_base_ap < 1):
        raise ValueError("고정 이동 AP는 양의 정수여야 합니다.")
    if data.get(ROLL_TARGET) != DESTINATION_TILE or type(data.get(VERSION)) is not int:
        raise ValueError("이동 비용 버전과 목적지 추첨 방식을 확인하세요.")
    if not isinstance(data.get(COST_ROWS), list):
        raise ValueError("이동 비용 행은 목록이어야 합니다.")
    fp, ap = {}, {}
    for row in data[COST_ROWS]:
        if not isinstance(row, dict) or not isinstance(row.get(TILE_ID), str) or not row[TILE_ID]:
            raise ValueError("이동 비용의 타일 ID를 확인하세요.")
        tile = row[TILE_ID]
        if tile in fp:
            raise ValueError(f"이동 비용 타일 ID 중복: {tile}")
        walkable = row.get(WALKABLE)
        if type(walkable) is not bool or (blocked_tiles is not None and walkable != (tile not in blocked_tiles)):
            raise ValueError(f"{tile}의 통행 설정이 지형과 다릅니다.")
        fp[tile] = _read_rule(row, FP)
        ap[tile] = _read_rule(row, AP, fixed_base=required_base_ap)
    missing = set(battle_tiles).union(field_tiles) - fp.keys()
    if missing:
        raise ValueError(f"이동 비용 누락: {sorted(missing)}")
    return TerrainCosts(data[VERSION], fp, ap)


def field_tile_at(terrain: dict, rows: Sequence[str], codes: Mapping[str, str], position: dict) -> str:
    """통행을 확인한 목적지의 비용 타일을 읽는다. 교량 양 끝은 지면, 상판은 도로다."""
    x, y = point(position)
    if find_bridge_surface(dict(column=x, row=y), terrain):
        return ROAD
    return codes[rows[y][x]]


def battle_cost_surface(
    raw: dict, version: int, rules: Mapping[str, dict | None], *,
    codes: Mapping[str, str] = MOVEMENT_TILES,
) -> dict:
    """상판을 반영한 전장에 사용한 비용만 복사한다. 다른 전투와 비용 사전을 공유하지 않는다."""
    board = movement_surface(raw, codes=codes)
    blocked = []
    used = {}
    for x, y, tile in terrain_cells(board[TILES]):
        if tile not in used:
            used[tile] = deepcopy(rules[tile])
        if used[tile] is None:
            blocked.append(dict(column=x, row=y))
    return dict(board, blocked=blocked, costVersion=version, apCosts=used)
