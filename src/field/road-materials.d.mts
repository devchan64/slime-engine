/** 필드에서 도로로 분류하는 지형 식별자 목록. */
export const FIELD_ROAD_TERRAINS: readonly string[];
/** 전달한 지형 식별자가 도로 분류에 속하는지 판정한다. */
export function isFieldRoadTerrain(currentTerrainName: string | undefined): boolean;
