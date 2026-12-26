"""정수 열·행 좌표. 왼쪽 위가 원점이고 오른쪽과 아래가 양의 방향이다."""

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
