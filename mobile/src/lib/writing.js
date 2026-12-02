/**
 * Penilaian sederhana latihan menulis: seberapa penuh dan rapi goresan
 * di dalam kotak huruf. Bukan pengenalan tulisan, hanya umpan balik ramah anak.
 */
export const PASS_SCORE = 45

const COLUMNS = 4
const ROWS = 4

/**
 * @param strokes daftar goresan, masing-masing berisi titik {x, y} dalam piksel kanvas
 * @param size ukuran sisi kanvas (piksel)
 */
export function scoreStrokes(strokes, size) {
  const limit = Number(size) > 0 ? Number(size) : 1
  const points = []
  let length = 0

  for (const stroke of strokes || []) {
    let previous = null
    for (const point of stroke || []) {
      if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) continue
      points.push(point)
      if (previous) {
        const segment = Math.hypot(point.x - previous.x, point.y - previous.y)
        // Lompatan jari yang terlalu jauh tidak dihitung penuh.
        length += Math.min(segment, limit * 0.25)
      }
      previous = point
    }
  }

  if (points.length < 4) {
    return { score: 0, coverage: 0, inside: 1, length: 0 }
  }

  const margin = limit * 0.04
  const cells = new Set()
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
    const column = Math.max(0, Math.min(COLUMNS - 1, Math.floor((point.x / limit) * COLUMNS)))
    const row = Math.max(0, Math.min(ROWS - 1, Math.floor((point.y / limit) * ROWS)))
    cells.add(`${column}:${row}`)
  }

  const coverage = cells.size / (COLUMNS * ROWS)
  const insideRatio = inside / points.length
  const lengthRatio = Math.min(1, length / (limit * 1.8))
  const score = Math.round(coverage * 55 + insideRatio * 25 + lengthRatio * 20)

  return {
    score: Math.max(0, Math.min(100, score)),
    coverage,
    inside: insideRatio,
    length: lengthRatio
  }
}
