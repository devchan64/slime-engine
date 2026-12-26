"""왼쪽 위를 원점으로 하는 격자와 셀 내부 좌표. 오른쪽과 아래가 양의 방향이다."""

from math import cos, isfinite, radians, sin

COLUMN = "column"
ROW = "row"
COLUMNS = "columns"
ROWS = "rows"
BLOCKED = "blocked"
START = "start"
END = "end"


def point(cell: dict) -> tuple[int, int]:
    return cell[COLUMN], cell[ROW]


def distance(a: tuple[int, int], b: tuple[int, int]) -> int:
    return abs(a[0] - b[0]) + abs(a[1] - b[1])


def grid_distance(start: dict, end: dict) -> int:
    return distance(point(start), point(end))


def square_cells(position: dict, board: dict, width: int) -> set[tuple[int, int]]:
    """오른쪽·아래 경계를 넘으면 기준점을 당겨 정사각형을 유지한다."""
    x = min(position[COLUMN], board[COLUMNS] - width)
    y = min(position[ROW], board[ROWS] - width)
    return {(x + dx, y + dy) for dx in range(width) for dy in range(width)}


def cardinal_step(origin: dict, target: dict) -> tuple[int, int] | None:
    """상하좌우 한 칸을 지정했을 때만 이동 벡터를 반환한다."""
    x, y = point(origin)
    col, row = point(target)
    if distance((x, y), (col, row)) != 1:
        return None
    return col - x, row - y


def bounded_neighbors(cell: tuple[int, int], columns: int, rows: int, directions: dict):
    """호출자가 지정한 방향 순서를 보존하고 경계 밖 후보를 제외한다."""
    x, y = cell
    for direction, (dx, dy) in directions.items():
        if 0 <= x + dx < columns and 0 <= y + dy < rows:
            yield direction, (x + dx, y + dy)


def board_cells(columns: int, rows: int):
    """왼쪽 위부터 각 행을 왼쪽에서 오른쪽으로 순회한다."""
    for row in range(rows):
        for column in range(columns):
            yield column, row


def center_row_edge(origin: dict, width: int, height: int) -> tuple[tuple[int, int], tuple[int, int]]:
    """직사각형 가운데 열에서 위아래 절반이 맞닿는 두 셀을 위에서부터 반환한다."""
    if width <= 0 or width % 2 == 0 or height <= 0 or height % 2 != 0:
        raise ValueError("가운데 경계는 양의 홀수 너비와 양의 짝수 높이가 필요합니다.")
    x, y = point(origin)
    column = x + width // 2
    lower_row = y + height // 2
    return (column, lower_row - 1), (column, lower_row)


def rectangle_cells(origin: dict, width: int, height: int):
    """지형 오브젝트의 원점을 고정한다. 경계 밖 셀도 잘라내거나 당기지 않는다."""
    x, y = point(origin)
    for dx in range(width):
        for dy in range(height):
            yield x + dx, y + dy


def within_range(steps: int, minimum: int, maximum: int) -> bool:
    """최소·최대 거리를 모두 포함한다. 뒤집힌 범위에는 어떤 거리도 속하지 않는다."""
    return minimum <= steps <= maximum


def cells_in_range(origin: dict, board: dict, minimum: int, maximum: int) -> list[dict]:
    """보드 안에서 맨해튼 거리의 양 끝을 포함해 행 우선 순서로 반환한다."""
    x, y = point(origin)
    return [
        dict(column=col, row=row)
        for row in range(max(0, y - maximum), min(board[ROWS], y + maximum + 1))
        for col in range(max(0, x - maximum), min(board[COLUMNS], x + maximum + 1))
        if within_range(distance((x, y), (col, row)), minimum, maximum)
    ]


def rotated_square_fits_cell(offset_x: float, offset_y: float, side: float, degrees: float) -> bool:
    """한 변이 1인 셀 안에서 중심 기준으로 회전한 정사각형이 경계에 닿는 것까지 허용한다."""
    if side <= 0 or not all(isfinite(value) for value in (offset_x, offset_y, side, degrees)):
        return False
    angle = radians(degrees)
    half_extent = side * (abs(sin(angle)) + abs(cos(angle))) / 2
    nearest_edge = min(offset_x, offset_y, 1 - offset_x, 1 - offset_y)
    return nearest_edge >= half_extent
