/**
 * Penilaian latihan menulis: seberapa dekat goresan anak dengan jalur huruf
 * yang ditunjukkan di kanvas (guide), seberapa penuh jalur itu ditelusuri,
 * serta apakah anak mulai dari titik awal hijau dan menelusuri sesuai
 * urutan goresan. Bukan pengenalan tulisan, hanya umpan balik ramah anak.
 */
import { starsForScore } from "./hijaiyah"

export const PASS_SCORE = 45

/** Jarak (bagian dari sisi kanvas) yang masih dianggap "di atas jalur". */
const TOLERANCE = 0.12
const COVER_TOLERANCE = 0.09
/** Jarak maksimal titik sentuh pertama ke titik awal hijau (bagian kanvas). */
const START_TOLERANCE = 0.06
const SAMPLE_STEP = 0.03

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

/**
 * Jalur panduan per goresan (piksel), lengkap dengan contoh titik berurutan
 * sepanjang jalur. Urutan contoh itulah yang dipakai untuk memeriksa arah
 * dan urutan goresan anak.
 */
function guideStrokeData(guide, size) {
  return ((guide && guide.strokes) || []).map(stroke => {
    const points = stroke.map(([x, y]) => ({ x: x * size, y: y * size }))
    const samples = []
    const step = Math.max(2, size * SAMPLE_STEP)
    let length = 0
    for (let index = 1; index < points.length; index += 1) {
      const a = points[index - 1]
      const b = points[index]
      const segmentLength = Math.hypot(b.x - a.x, b.y - a.y)
      length += segmentLength
      const count = Math.max(1, Math.ceil(segmentLength / step))
      const tangentX = segmentLength ? (b.x - a.x) / segmentLength : 0
      const tangentY = segmentLength ? (b.y - a.y) / segmentLength : 0
      for (let sample = 0; sample <= count; sample += 1) {
        if (index > 1 && sample === 0) continue
        const t = sample / count
        samples.push({
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
          tangentX,
          tangentY
        })
      }
    }
    return { points, samples, length }
  })
}

/** Titik-titik panduan untuk tahap "tanpa garis": jarak antar titik ±5,5% kanvas. */
export function guideDotMarkers(guide, size) {
  const limit = Number(size) > 0 ? Number(size) : 1
  const step = Math.max(6, limit * 0.055)
  const dots = []
  for (const stroke of guideStrokeData(guide, limit)) {
    let lastX = null
    let lastY = null
    for (const sample of stroke.samples) {
      if (lastX === null || Math.hypot(sample.x - lastX, sample.y - lastY) >= step) {
        dots.push({ x: sample.x, y: sample.y })
        lastX = sample.x
        lastY = sample.y
      }
    }
  }
  return dots
}

/**
 * Bahan tanda di layar hasil: bagian jalur panduan yang belum tersentuh dan
 * bagian goresan anak yang jauh dari jalur.
 */
export function writingFeedback(strokes, size, guide) {
  const limit = Number(size) > 0 ? Number(size) : 1
  const guideStrokes = guideStrokeData(guide, limit)
  const segments = guideSegments(guide, limit)
  const points = []
  for (const stroke of strokes || []) {
    for (const point of stroke || []) {
      if (point && Number.isFinite(point.x) && Number.isFinite(point.y)) points.push(point)
    }
  }

  // Tanda di layar hasil memakai toleransi lebih ketat daripada penilaian:
  // bagian yang benar-benar belum tersentuh harus terlihat jelas.
  const coverTolerance = limit * 0.045
  const missed = []
  for (const guideStroke of guideStrokes) {
    let run = null
    for (const sample of guideStroke.samples) {
      let best = Infinity
      for (const point of points) {
        const distance = (point.x - sample.x) ** 2 + (point.y - sample.y) ** 2
        if (distance < best) best = distance
      }
      if (Math.sqrt(best) > coverTolerance) {
        if (run) run.push({ x: sample.x, y: sample.y })
        else {
          run = [{ x: sample.x, y: sample.y }]
          missed.push(run)
        }
      } else {
        run = null
      }
    }
  }

  const tolerance = limit * TOLERANCE
  const offPath = []
  for (const stroke of strokes || []) {
    let run = null
    for (let index = 1; index < (stroke || []).length; index += 1) {
      const a = stroke[index - 1]
      const b = stroke[index]
      const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      if (distanceToGuide(middle, segments) > tolerance) {
        if (run) run.push({ x: b.x, y: b.y })
        else {
          run = [{ x: a.x, y: a.y }, { x: b.x, y: b.y }]
          offPath.push(run)
        }
      } else {
        run = null
      }
    }
  }

  return { missed: missed.filter(run => run.length >= 2), offPath }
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
 * Ikuti posisi jari sepanjang jalur panduan lalu ukur seberapa konsisten
 * jari bergerak maju. Goresan yang mundur, berhenti di satu tempat, atau
 * bolak-balik tidak mendapat nilai urutan.
 */
function smoothPoints(points) {
  if (points.length < 5) return points
  const radius = 2
  const smoothed = []
  for (let index = 0; index < points.length; index += 1) {
    const from = Math.max(0, index - radius)
    const to = Math.min(points.length - 1, index + radius)
    let x = 0
    let y = 0
    for (let neighbour = from; neighbour <= to; neighbour += 1) {
      x += points[neighbour].x
      y += points[neighbour].y
    }
    const count = to - from + 1
    smoothed.push({ x: x / count, y: y / count })
  }
  return smoothed
}

/** Ambil titik tiap `step` piksel sepanjang goresan (mengurangi derau jari). */
function resamplePath(points, step) {
  if (!points.length) return []
  const output = [points[0]]
  let carried = 0
  for (let index = 1; index < points.length; index += 1) {
    const a = points[index - 1]
    const b = points[index]
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    if (!length) continue
    let travelled = step - carried
    while (travelled <= length) {
      const t = travelled / length
      output.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
      travelled += step
    }
    carried = length - (travelled - step)
  }
  const last = points[points.length - 1]
  const tail = output[output.length - 1]
  if (Math.hypot(last.x - tail.x, last.y - tail.y) > step * 0.4) output.push(last)
  return output
}

/**
 * Bagian jalur yang ditelusuri ke arah yang benar, dibandingkan seluruh
 * jarak yang ditelusuri. Arah jari di setiap langkah dibandingkan dengan
 * arah garis panduan di titik terdekat, jadi goresan terbalik (termasuk pada
 * huruf yang jalurnya menutup lingkaran) tidak mendapat nilai urutan, dan
 * goresan bolak-balik hanya mendapat setengah.
 */
function trackOrder(points, guideStroke, limit) {
  const trace = resamplePath(smoothPoints(points), Math.max(8, limit * 0.04))
  const samples = guideStroke.samples
  let forwardWeight = 0
  let backwardWeight = 0
  for (let index = 1; index < trace.length; index += 1) {
    const a = trace[index - 1]
    const b = trace[index]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const length = Math.hypot(dx, dy)
    if (length < 1) continue
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    const nearest = nearestSample(middle, samples)
    const alignment =
      (dx / length) * samples[nearest.index].tangentX +
      (dy / length) * samples[nearest.index].tangentY
    if (alignment > 0) forwardWeight += length * alignment
    else backwardWeight += length * -alignment
  }
  const total = forwardWeight + backwardWeight
  return total > 0 ? forwardWeight / total : 0
}

function nearestSample(point, samples) {
  let best = Infinity
  let bestIndex = 0
  for (let index = 0; index < samples.length; index += 1) {
    const dx = point.x - samples[index].x
    const dy = point.y - samples[index].y
    const distance = dx * dx + dy * dy
    if (distance < best) {
      best = distance
      bestIndex = index
    }
  }
  return { distance: Math.sqrt(best), index: bestIndex }
}

/**
 * Nilai satu goresan anak terhadap satu goresan panduan: kedekatan, arah
 * (tidak mundur), dan apakah dimulai dari titik awal hijau.
 */
function analyseStroke(written, guideStroke, limit) {
  const usable = (written || []).filter(
    point => point && Number.isFinite(point.x) && Number.isFinite(point.y)
  )
  const samples = guideStroke.samples
  if (!usable.length || samples.length < 2) return null

  const tolerance = limit * TOLERANCE
  const indexes = []
  let closeness = 0
  for (const point of usable) {
    const nearest = nearestSample(point, samples)
    indexes.push(nearest.index)
    if (nearest.distance < tolerance) closeness += 1 - nearest.distance / tolerance
  }
  const precision = closeness / usable.length

  // Titik awal: sentuhan pertama harus dekat titik hijau dan berada di
  // bagian paling awal jalur, bukan di tengah atau di ujungnya. Rata-rata
  // beberapa titik pertama dipakai supaya goyang jari tidak salah dibaca.
  const head = usable.slice(0, Math.min(3, usable.length))
  const headX = head.reduce((total, point) => total + point.x, 0) / head.length
  const headY = head.reduce((total, point) => total + point.y, 0) / head.length
  const headIndex = nearestSample({ x: headX, y: headY }, samples).index
  const startDistance = Math.hypot(headX - samples[0].x, headY - samples[0].y) / limit
  const startFraction = headIndex / (samples.length - 1)
  const start =
    startDistance <= START_TOLERANCE && startFraction <= 0.25
      ? 1
      : startDistance <= START_TOLERANCE * 1.7 && startFraction <= 0.4
        ? 0.5
        : 0

  // Urutan: ikuti posisi jari sepanjang jalur panduan. Goresan yang benar
  // bergerak maju terus; goresan terbalik atau bolak-balik tidak.
  const order = trackOrder(usable, guideStroke, limit)

  const quality = precision * (0.35 + 0.65 * order) * (0.5 + 0.5 * start)
  return { quality, start, order, precision }
}

/**
 * Bintang hanya boleh penuh kalau cara menulisnya juga benar: mulai dari
 * titik awal hijau dan mengikuti urutan goresan.
 */
export function starsForWriting(score, start, order) {
  const stars = starsForScore(score)
  const methodRight = start >= 0.7 && order >= 0.75
  return methodRight ? stars : Math.min(stars, 1)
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
  const guideStrokes = guideStrokeData(guide, limit)
  const guideLength = guideStrokes.reduce((total, stroke) => total + stroke.length, 0)

  if (!segments.length || !guideStrokes.length) {
    return { score: 0, precision: 0, coverage: 0, inside: 1, start: 0, order: 0 }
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
    return { score: 0, precision: 0, coverage: 0, inside: insideRatio, start: 0, order: 0 }
  }

  // Ketepatan: rata-rata kedekatan tiap titik jari ke jalur huruf.
  const tolerance = limit * TOLERANCE
  let closeness = 0
  for (const point of points) {
    const distance = distanceToGuide(point, segments)
    if (distance < tolerance) closeness += 1 - distance / tolerance
  }
  const precision = closeness / points.length

  // Kelengkapan: bagian jalur yang tersentuh jari dan panjang jalur yang
  // benar-benar ditelusuri (bukan hanya dilewati dekat-dekat).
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
  const sampleCoverage = samples.length ? covered / samples.length : 0

  let tracedLength = 0
  for (const stroke of strokes || []) {
    const trace = resamplePath(smoothPoints(stroke || []), Math.max(6, limit * 0.04))
    for (let index = 1; index < trace.length; index += 1) {
      const a = trace[index - 1]
      const b = trace[index]
      const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      if (distanceToGuide(middle, segments) <= coverTolerance) {
        tracedLength += Math.hypot(b.x - a.x, b.y - a.y)
      }
    }
  }
  const tracedRatio = guideLength ? tracedLength / guideLength : 0
  const coverage = Math.min(sampleCoverage, Math.min(1, tracedRatio * 1.1))
  // Menelusuri ulang jalur yang sama (bolak-balik) juga bukan cara menulis.
  const retrace = 1 - 0.55 * Math.min(1, Math.max(0, tracedRatio - 1.25))

  // Cocokkan tiap goresan panduan (berurutan) dengan goresan anak terbaik.
  const usable = (strokes || []).filter(stroke => (stroke || []).length)
  const used = new Array(usable.length).fill(false)
  let startTotal = 0
  let orderTotal = 0
  let usedPoints = 0
  for (const guideStroke of guideStrokes) {
    let bestIndex = -1
    let bestMatch = null
    for (let index = 0; index < usable.length; index += 1) {
      if (used[index]) continue
      const match = analyseStroke(usable[index], guideStroke, limit)
      if (match && (!bestMatch || match.quality > bestMatch.quality)) {
        bestMatch = match
        bestIndex = index
      }
    }
    if (bestMatch) {
      used[bestIndex] = true
      usedPoints += usable[bestIndex].length
      startTotal += bestMatch.start
      orderTotal += bestMatch.order
    }
  }
  const start = startTotal / guideStrokes.length
  const order = orderTotal / guideStrokes.length

  // Goresan tambahan yang tidak dipakai (coretan liar) mengurangi nilai.
  const extraRatio = points.length ? Math.max(0, points.length - usedPoints) / points.length : 0
  const tidy = 1 - 0.25 * Math.min(1, extraRatio)

  const startFactor = 0.4 + 0.6 * start
  const orderFactor = Math.pow(order, 1.8)
  const raw =
    Math.pow(coverage, 1.05) *
    Math.pow(precision, 0.5) *
    (0.9 + 0.1 * insideRatio) *
    startFactor *
    orderFactor *
    retrace *
    tidy
  const score = Math.round(Math.min(1, Math.max(0, raw)) * 100)

  return { score, precision, coverage, inside: insideRatio, start, order }
}
