import { dayKey } from "./review"

/** Waktu belajar: pencatatan pemakaian harian, batas waktu, dan laporan orang tua. */
export const MINUTE = 60000
const DAY = 86400000
const MAX_DAY_MS = 12 * 60 * MINUTE
const USAGE_KEEP_DAYS = 14

export const DEFAULT_LIMITS = {
  enabled: false,
  minutes: 30,
  startHour: 0,
  endHour: 24,
  bonusDay: "",
  bonusMinutes: 0,
  bypassDay: ""
}

/** Pilihan batas harian dalam menit; 0 = tanpa batas. */
export const MINUTE_CHOICES = [0, 15, 30, 45, 60, 90]
export const HOUR_CHOICES = [0, 6, 7, 8, 9, 12, 13, 16, 17, 18, 19, 20, 21, 22, 24]

/** Rapikan pengaturan batas agar selalu punya nilai yang masuk akal. */
export function normalizeLimits(value) {
  const source = value && typeof value === "object" ? value : {}
  const minutes = Number(source.minutes)
  const startHour = Number(source.startHour)
  const endHour = Number(source.endHour)
  return {
    enabled: source.enabled === true,
    minutes: MINUTE_CHOICES.includes(minutes) ? minutes : DEFAULT_LIMITS.minutes,
    startHour: Number.isInteger(startHour) && startHour >= 0 && startHour <= 23 ? startHour : 0,
    endHour: Number.isInteger(endHour) && endHour >= 1 && endHour <= 24 ? endHour : 24,
    bonusDay: typeof source.bonusDay === "string" ? source.bonusDay : "",
    bonusMinutes: Math.max(0, Math.min(180, Math.round(Number(source.bonusMinutes) || 0))),
    bypassDay: typeof source.bypassDay === "string" ? source.bypassDay : ""
  }
}

function pruneUsage(usage, now) {
  const oldest = dayKey(now - (USAGE_KEEP_DAYS - 1) * DAY)
  const next = {}
  for (const [key, value] of Object.entries(usage || {})) {
    if (key >= oldest) next[key] = Math.max(0, Number(value) || 0)
  }
  return next
}

/** Tambahkan durasi pemakaian (ms) ke hari ini. */
export function addUsageEntry(usage, ms, now = Date.now()) {
  const amount = Math.max(0, Math.round(Number(ms) || 0))
  const next = pruneUsage(usage, now)
  if (!amount) return next
  const today = dayKey(now)
  next[today] = Math.min(MAX_DAY_MS, (Number(next[today]) || 0) + amount)
  return next
}

/** Pemakaian hari ini dalam milidetik. */
export function usageToday(usage, now = Date.now()) {
  return Math.max(0, Number((usage || {})[dayKey(now)]) || 0)
}

/** Format durasi ringkas untuk orang tua/anak: "45 mnt", "1 jam 15 mnt". */
export function formatMinutes(ms) {
  const minutes = Math.max(0, Math.round((Number(ms) || 0) / MINUTE))
  if (minutes < 60) return `${minutes} mnt`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest ? `${hours} jam ${rest} mnt` : `${hours} jam`
}

function isWithinWindow(limits, hour) {
  if (limits.startHour === 0 && limits.endHour === 24) return true
  if (limits.startHour < limits.endHour) return hour >= limits.startHour && hour < limits.endHour
  return hour >= limits.startHour || hour < limits.endHour
}

export function windowLabel(limits) {
  const value = normalizeLimits(limits)
  if (value.startHour === 0 && value.endHour === 24) return "Sepanjang hari"
  const pad = hour => String(hour).padStart(2, "0")
  return `${pad(value.startHour)}.00–${pad(value.endHour)}.00`
}

/**
 * Apakah anak boleh memakai aplikasi sekarang?
 * Dua aturan: batas menit per hari dan jam belajar. Tambahan waktu dari PIN
 * orang tua berlaku hanya untuk hari itu.
 */
export function limitState(profile, now = Date.now()) {
  const source = profile && typeof profile === "object" ? profile : {}
  const limits = normalizeLimits(source.limits)
  const today = dayKey(now)
  const usedMs = usageToday(source.usage, now)
  const bonusMinutes = limits.bonusDay === today ? limits.bonusMinutes : 0
  const quotaMs = limits.minutes > 0 ? (limits.minutes + bonusMinutes) * MINUTE : 0
  const remainingMs = quotaMs ? Math.max(0, quotaMs - usedMs) : Infinity
  const bypassed = limits.bypassDay === today
  const inWindow = bypassed || isWithinWindow(limits, new Date(now).getHours())
  const quotaBlocked = quotaMs > 0 && usedMs >= quotaMs
  const clockBlocked = !inWindow
  return {
    limits,
    usedMs,
    quotaMs,
    remainingMs,
    bonusMinutes,
    inWindow,
    blocked: limits.enabled && (quotaBlocked || clockBlocked),
    reason: quotaBlocked ? "quota" : clockBlocked ? "clock" : ""
  }
}

export function limitMessage(state) {
  if (state.reason === "quota") {
    return `Batas ${formatMinutes(state.quotaMs)} belajar hari ini sudah tercapai. Istirahat dulu ya.`
  }
  if (state.reason === "clock") {
    return `Sekarang di luar jam belajar (${windowLabel(state.limits)}). Ayo main lagi nanti.`
  }
  return ""
}

const WEEKDAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"]

/** Ringkasan 7 hari terakhir untuk panel orang tua. */
export function learningReport(profile, now = Date.now()) {
  const source = profile && typeof profile === "object" ? profile : {}
  const usage = source.usage || {}
  const days = []
  let totalMs = 0
  for (let offset = 6; offset >= 0; offset--) {
    const time = now - offset * DAY
    const ms = Math.max(0, Number(usage[dayKey(time)]) || 0)
    totalMs += ms
    days.push({
      key: dayKey(time),
      ms,
      minutes: Math.round(ms / MINUTE),
      label: WEEKDAYS[new Date(time).getDay()],
      today: offset === 0
    })
  }
  let hits = 0
  let misses = 0
  for (const entry of Object.values(source.review || {})) {
    hits += Math.max(0, Number(entry && entry.hits) || 0)
    misses += Math.max(0, Number(entry && entry.misses) || 0)
  }
  let streak = 0
  for (let index = days.length - 1; index >= 0; index--) {
    if (days[index].ms <= 0) break
    streak += 1
  }
  return {
    days,
    totalMs,
    averageMs: Math.round(totalMs / 7),
    activeDays: days.filter(day => day.ms > 0).length,
    learned: Object.keys(source.learned || {}).length,
    stories: Object.keys(source.stories || {}).length,
    mistakes: Object.keys(source.mistakes || {}).length,
    reviewTotal: hits + misses,
    accuracy: hits + misses ? Math.round((hits / (hits + misses)) * 100) : 0,
    streak
  }
}

/**
 * Panel orang tua tidak dihitung sebagai waktu belajar anak.
 * Flag modul sederhana supaya penjaga waktu tahu tanpa perlu router.
 */
let trackingPaused = false

export function setTrackingPaused(value) {
  trackingPaused = value === true
}

export function isTrackingPaused() {
  return trackingPaused
}
