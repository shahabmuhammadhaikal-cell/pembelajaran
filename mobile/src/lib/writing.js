/**
 * Penilaian latihan menulis: seberapa dekat goresan anak dengan jalur huruf
 * yang ditunjukkan di kanvas (guide), dan seberapa penuh jalur itu
 * ditelusuri. Bukan pengenalan tulisan, hanya umpan balik ramah anak.
 */
export const PASS_SCORE = 45

/** Jarak (bagian dari sisi kanvas) yang masih dianggap "di atas jalur". */
const TOLERANCE = 0.12
const COVER_TOLERANCE = 0.14
const SAMPLE_STEP = 0.035

function distanceToSegment(point, a, b) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lengthSquared = dx * dx + dy * dy
  if (!lengthSquared) return Math.hypot(point.x - a.x, point.y - a.y)
  let t = ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared
  t = Math.max(0, Math.min(1, t))
  return Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy))
}

function distanceToGuide(point, segments) {
  let best = Infinity
  for (const [a, b] of segments) {
    const distance = distanceToSegment(point, a, b)
    if (distance < best) best = distance
  }
  return best
}

/** Ubah jalur panduan ternormalisasi (0–1) menjadi segmen garis berukuran kanvas. */
export function guideSegments(guide, size) {
  const limit = Number(size) > 0 ? Number(size) : 1
  const segments = []
  for (const stroke of (guide && guide.strokes) || []) {
    for (let index = 1; index < stroke.length; index += 1) {
      const [ax, ay] = stroke[index - 1]
      const [bx, by] = stroke[index]
      segments.push([
        { x: ax * limit, y: ay * limit },
        { x: bx * limit, y: by * limit }
      ])
    }
  }
  return segments
}

function guideSamples(segments, size) {
  const step = Math.max(2, size * SAMPLE_STEP)
  const samples = []
  for (const [a, b] of segments) {
    const count = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step))
    for (let index = 0; index <= count; index += 1) {
      const t = index / count
      samples.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
    }
  }
  return samples
}

/**
 * @param strokes daftar goresan, masing-masing berisi titik {x, y} dalam piksel kanvas
 * @param size ukuran sisi kanvas (piksel)
 * @param guide jalur panduan huruf {strokes, dots} dari hijaiyahPaths.js
 */
export function scoreStrokes(strokes, size, guide) {
  const limit = Number(size) > 0 ? Number(size) : 1
  const points = []
  const segments = guideSegments(guide, limit)

  if (!segments.length) {
    return { score: 0, precision: 0, coverage: 0, inside: 1 }
  }

  for (const stroke of strokes || []) {
    for (const point of stroke || []) {
      if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) continue
      points.push(point)
    }
  }

  const margin = limit * 0.04
  let inside = 0
  for (const point of points) {
    if (
      point.x >= margin &&
      point.x <= limit - margin &&
      point.y >= margin &&
      point.y <= limit - margin
    ) {
      inside += 1
    }
  }
  const insideRatio = points.length ? inside / points.length : 0

  if (points.length < 4) {
    return { score: 0, precision: 0, coverage: 0, inside: insideRatio }
  }

  // Ketepatan: rata-rata kedekatan tiap titik jari ke jalur huruf.
  const tolerance = limit * TOLERANCE
  let closeness = 0
  for (const point of points) {
    const distance = distanceToGuide(point, segments)
    if (distance < tolerance) closeness += 1 - distance / tolerance
  }
  const precision = closeness / points.length

  // Kelengkapan: bagian jalur yang tersentuh jari.
  const samples = guideSamples(segments, limit)
  const coverTolerance = limit * COVER_TOLERANCE
  let covered = 0
  for (const sample of samples) {
    let best = Infinity
    for (const point of points) {
      const distance = (point.x - sample.x) ** 2 + (point.y - sample.y) ** 2
      if (distance < best) best = distance
    }
    if (Math.sqrt(best) <= coverTolerance) covered += 1
  }
  const coverage = samples.length ? covered / samples.length : 0

  const raw = Math.pow(coverage, 1.2) * Math.pow(precision, 0.5) * (0.9 + 0.1 * insideRatio)
  const score = Math.round(Math.min(1, Math.max(0, raw)) * 100)

  return { score, precision, coverage, inside: insideRatio }
}
