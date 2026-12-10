import type { NormalizedPoint, ZonePolygon } from '../types/vericam';

/**
 * Algoritmo Ray-Casting para determinar si un punto normalizado (0..1)
 * se encuentra dentro del polígono de Zona Restringida de 4 vértices.
 */
export function isPointInPolygon(
  point: NormalizedPoint,
  polygon: ZonePolygon,
): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi + Number.EPSILON) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Verifica si una detección (persona u objeto) invade el perímetro restringido,
 * evaluando el centro inferior (pies del intruso), el centro geométrico y esquinas inferiores.
 */
export function isBboxInZone(
  bbox: { x: number; y: number; width: number; height: number },
  polygon: ZonePolygon,
): boolean {
  const bottomCenter: NormalizedPoint = {
    x: bbox.x + bbox.width / 2,
    y: bbox.y + bbox.height * 0.92,
  };
  const center: NormalizedPoint = {
    x: bbox.x + bbox.width / 2,
    y: bbox.y + bbox.height / 2,
  };
  const bottomLeft: NormalizedPoint = {
    x: bbox.x + bbox.width * 0.2,
    y: bbox.y + bbox.height * 0.92,
  };
  const bottomRight: NormalizedPoint = {
    x: bbox.x + bbox.width * 0.8,
    y: bbox.y + bbox.height * 0.92,
  };

  return (
    isPointInPolygon(bottomCenter, polygon) ||
    isPointInPolygon(center, polygon) ||
    isPointInPolygon(bottomLeft, polygon) ||
    isPointInPolygon(bottomRight, polygon)
  );
}
