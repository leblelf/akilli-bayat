// A single, closed WGS84 ring for local working areas (not cadastral boundaries).
const epsilon = 1e-10;
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const onSegment = (a, b, p) => Math.abs(cross(a, b, p)) <= epsilon && p[0] >= Math.min(a[0], b[0]) - epsilon && p[0] <= Math.max(a[0], b[0]) + epsilon && p[1] >= Math.min(a[1], b[1]) - epsilon && p[1] <= Math.max(a[1], b[1]) + epsilon;
function intersects(a, b, c, d) {
  const abC = cross(a, b, c), abD = cross(a, b, d), cdA = cross(c, d, a), cdB = cross(c, d, b);
  return ((abC > epsilon && abD < -epsilon || abC < -epsilon && abD > epsilon) &&
    (cdA > epsilon && cdB < -epsilon || cdA < -epsilon && cdB > epsilon)) ||
    onSegment(a, b, c) || onSegment(a, b, d) || onSegment(c, d, a) || onSegment(c, d, b);
}
export function polygonProblem(points) {
  if (!Array.isArray(points) || points.length < 4 || points.length > 200 || points.some(p => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite) || Math.abs(p[0]) > 180 || Math.abs(p[1]) > 90)) return 'En az üç köşeli, geçerli koordinatları olan bir alan çizin.';
  if (!same(points[0], points.at(-1))) return 'Alan kapalı olmalıdır.';
  const vertices = points.slice(0, -1), count = vertices.length;
  if (new Set(vertices.map(p => p.join(','))).size !== count) return 'Aynı köşe birden fazla kullanılamaz.';
  if (points.slice(1).some((p, i) => Math.abs(p[0] - points[i][0]) > 180)) return 'Tarih değiştirme çizgisini geçen alanlar desteklenmiyor.';
  for (let i = 0; i < count; i++) {
    const a = vertices[i], b = vertices[(i + 1) % count], c = vertices[(i + 2) % count];
    if (Math.abs(cross(a, b, c)) <= epsilon && (onSegment(a, b, c) || onSegment(b, c, a))) return 'Alan kenarları üst üste gelemez.';
    for (let j = i + 1; j < count; j++) {
      if (j === i + 1 || i === 0 && j === count - 1) continue;
      if (intersects(a, b, vertices[j], vertices[(j + 1) % count])) return 'Alan kenarları birbiriyle kesişemez veya birbirine değemez.';
    }
  }
  const origin = vertices[0];
  let twiceArea = 0;
  for (let i = 1; i < count - 1; i++) twiceArea += cross(origin, vertices[i], vertices[i + 1]);
  return Math.abs(twiceArea) <= epsilon ? 'Alan çok küçük veya köşeler aynı doğru üzerinde.' : null;
}
