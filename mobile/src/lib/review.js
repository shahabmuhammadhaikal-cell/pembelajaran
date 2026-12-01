import { TOPIC_MAP } from "./data"

const DAY = 86400000

/** Jarak ulangan per kotak hafalan (hari): 1, 3, 7, 14, 30. */
export const REVIEW_BOX_DAYS = [0, 1, 3, 7, 14, 30]
export const REVIEW_LIMIT = 12
export const MISSION_REWARD = 5

/** Kunci tanggal lokal, supaya misi harian berganti saat tengah malam. */
export function dayKey(now = Date.now()) {
  const date = new Date(now)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
}

/** Misi hari ini; otomatis kosong lagi jika tanggalnya sudah berganti. */
export function currentMission(mission, now = Date.now()) {
  const source = mission && typeof mission === "object" ? mission : {}
  if (source.day !== dayKey(now)) {
    return { day: dayKey(now), keys: {}, reviews: 0, games: 0, claimed: false }
  }
  return {
    day: source.day,
    keys: { ...(source.keys || {}) },
    reviews: Number(source.reviews) || 0,
    games: Number(source.games) || 0,
    claimed: source.claimed === true,
    claimedAt: Number(source.claimedAt) || 0
  }
}

/** Tiga tugas harian yang menutup misi hari ini. */
export const MISSION_TASKS = [
  { id: "learn", emoji: "📚", label: "Pelajari 8 kata", target: 8, value: mission => Object.keys(mission.keys || {}).length },
  { id: "review", emoji: "🔁", label: "Ulangi 5 kata", target: 5, value: mission => mission.reviews },
  { id: "play", emoji: "🎮", label: "Main 1 permainan", target: 1, value: mission => mission.games }
]

export function missionProgress(mission, now = Date.now()) {
  const today = currentMission(mission, now)
  return MISSION_TASKS.map(task => {
    const value = Math.min(task.target, Math.max(0, Number(task.value(today)) || 0))
    return { ...task, value, done: value >= task.target, percent: Math.round((value / task.target) * 100) }
  })
}

export function missionDone(tasks) {
  return tasks.length > 0 && tasks.every(task => task.done)
}

/** Jadwal ulangan berikutnya: benar → naik kotak, salah → kembali ke kotak 1. */
export function scheduleReview(entry, correct, now = Date.now()) {
  const previous = entry && typeof entry === "object" ? entry : {}
  const previousBox = Math.max(1, Math.min(REVIEW_BOX_DAYS.length - 1, Number(previous.box) || 1))
  const box = correct ? Math.min(REVIEW_BOX_DAYS.length - 1, previousBox + 1) : 1
  return {
    box,
    due: now + (REVIEW_BOX_DAYS[box] || 1) * DAY,
    at: now,
    hits: (Number(previous.hits) || 0) + (correct ? 1 : 0),
    misses: (Number(previous.misses) || 0) + (correct ? 0 : 1)
  }
}

/** Kata yang sudah waktunya diulang, diurutkan dari yang paling lama menunggu. */
export function dueWords(review, now = Date.now(), limit = REVIEW_LIMIT) {
  const list = []
  for (const [signature, entry] of Object.entries(review || {})) {
    if (!entry || (Number(entry.due) || 0) > now) continue
    const separator = signature.indexOf(":")
    if (separator < 1) continue
    const topicId = signature.slice(0, separator)
    const key = signature.slice(separator + 1)
    const topic = TOPIC_MAP[topicId]
    const item = topic && topic.items.find(word => word.key === key)
    if (!topic || !item) continue
    list.push({
      ...item,
      signature,
      topicId,
      topicLabel: topic.label,
      box: Number(entry.box) || 1,
      due: Number(entry.due) || 0,
      topicColor: topic.color
    })
  }
  return list.sort((a, b) => a.due - b.due).slice(0, limit)
}

/** Jumlah kata yang sedang menunggu giliran ulangan. */
export function dueCount(review, now = Date.now()) {
  let count = 0
  for (const entry of Object.values(review || {})) {
    if (entry && (Number(entry.due) || 0) <= now) count += 1
  }
  return count
}
