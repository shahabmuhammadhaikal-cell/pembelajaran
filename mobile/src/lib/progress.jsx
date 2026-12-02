import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { STICKERS } from "./data"
import {
  MISSION_REWARD,
  currentMission,
  dayKey,
  missionDone,
  missionProgress,
  scheduleReview
} from "./review"
import { DEFAULT_LIMITS, addUsageEntry, normalizeLimits } from "./usage"

const STORAGE_KEY = "pembelajar-mobile-v2"
const LEGACY_KEY = "pembelajar-mobile-v1"
export const MISTAKE_LIMIT = 80
/** Server juga membatasi jumlah profil; angka ini harus sama dengan MAX_PROFILES di backend. */
export const MAX_PROFILES = 6
export const PROFILE_AVATARS = ["🐣", "🦉", "🐧", "🦄", "🐬", "🦖", "🐼", "🐯", "🚀", "🌸", "⚽", "🧸"]

export const DEFAULT_KIDS = {
  stars: 0,
  learned: {},
  topicsDone: {},
  stickers: {},
  stories: {},
  mistakes: {},
  review: {},
  mission: {},
  writing: {},
  usage: {},
  limits: { ...DEFAULT_LIMITS },
  best: { guess: 0, listen: 0, sentence: 0, letter: 0, match: 0 },
  lastTopic: "",
  settings: { lang: "id", sound: true, slow: false, length: "normal" }
}

const KidsContext = createContext(null)

/** Buka stiker bertanda "Kumpulkan N bintang" sesuai jumlah bintang profil. */
function applyStarStickers(state) {
  const unlocked = { ...state.stickers }
  let changed = false
  for (const sticker of STICKERS) {
    const match = /^star-(\d+)$/.exec(sticker.id)
    if (!match || unlocked[sticker.id]) continue
    if (state.stars >= Number(match[1])) {
      unlocked[sticker.id] = Date.now()
      changed = true
    }
  }
  return changed ? { ...state, stickers: unlocked } : state
}

/** Catat aktivitas ke misi hari ini dan beri hadiah sekali saat semua tugas selesai. */
function bumpMission(profile, change, now = Date.now()) {
  const mission = change(currentMission(profile.mission, now))
  const next = { ...profile, mission }
  if (mission.claimed || !missionDone(missionProgress(mission, now))) return next
  return applyStarStickers({
    ...next,
    stars: next.stars + MISSION_REWARD,
    mission: { ...mission, claimed: true, claimedAt: now }
  })
}

/** Satu profil anak: data progres + nama dan avatar. */
export function makeProfile(id, name = "Anak", avatar = "🐣", extra = {}) {
  return {
    ...DEFAULT_KIDS,
    ...extra,
    id,
    name,
    avatar,
    createdAt: Number(extra.createdAt) || Date.now(),
    resetAt: Number(extra.resetAt) || 0,
    learned: { ...(extra.learned || {}) },
    topicsDone: { ...(extra.topicsDone || {}) },
    stickers: { ...(extra.stickers || {}) },
    stories: { ...(extra.stories || {}) },
    mistakes: { ...(extra.mistakes || {}) },
    review: { ...(extra.review || {}) },
    mission: { ...(extra.mission || {}) },
    writing: { ...(extra.writing || {}) },
    usage: { ...(extra.usage || {}) },
    limits: normalizeLimits(extra.limits),
    best: { ...DEFAULT_KIDS.best, ...(extra.best || {}) },
    settings: { ...DEFAULT_KIDS.settings, ...(extra.settings || {}) }
  }
}

function makeDefaultDoc() {
  return { active: "p1", profiles: { p1: makeProfile("p1") } }
}

/** Rapikan dokumen progres agar selalu punya profil aktif yang valid. */
export function normalizeDoc(value) {
  const source = value && typeof value === "object" ? value : {}
  const profiles = {}
  const entries = Object.entries(source.profiles && typeof source.profiles === "object" ? source.profiles : {})
  for (const [rawId, rawProfile] of entries) {
    if (Object.keys(profiles).length >= MAX_PROFILES) break
    const id = String(rawId).replace(/[^a-zA-Z0-9_-]+/g, "").slice(0, 40)
    if (!id || !rawProfile || typeof rawProfile !== "object") continue
    profiles[id] = makeProfile(id, String(rawProfile.name || "Anak").slice(0, 20), rawProfile.avatar || "🐣", rawProfile)
  }
  if (!Object.keys(profiles).length) return makeDefaultDoc()
  const active = profiles[source.active] ? source.active : Object.keys(profiles)[0]
  return { active, profiles }
}

function newProfileId(profiles) {
  let index = Object.keys(profiles).length + 1
  while (profiles[`p${index}`]) index += 1
  return `p${index}`
}

export function KidsProvider({ children }) {
  const [docState, setDocState] = useState(makeDefaultDoc)
  const [ready, setReady] = useState(false)
  const docRef = useRef(docState)
  docRef.current = docState

  // Muat progres tersimpan; data versi lama (satu anak) dipindah jadi profil pertama.
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY)
        if (raw) {
          if (!cancelled) setDocState(normalizeDoc(JSON.parse(raw)))
          return
        }
        const legacy = await AsyncStorage.getItem(LEGACY_KEY)
        if (legacy && !cancelled) {
          setDocState(normalizeDoc({ active: "p1", profiles: { p1: { ...JSON.parse(legacy), name: "Anak" } } }))
        }
      } catch {
        /* data rusak: mulai dari awal */
      } finally {
        if (!cancelled) setReady(true)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!ready) return
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(docState)).catch(() => {})
  }, [docState, ready])

  /** Ubah profil yang sedang aktif saja. */
  const updateActive = useCallback(updater => {
    setDocState(previous => {
      const current = previous.profiles[previous.active]
      if (!current) return previous
      const next = typeof updater === "function" ? updater(current, previous) : updater
      if (!next || next === current) return previous
      return { ...previous, profiles: { ...previous.profiles, [previous.active]: next } }
    })
  }, [])

  const addStars = useCallback(
    amount => {
      const value = Math.max(0, Math.round(Number(amount) || 0))
      if (!value) return
      updateActive(profile => applyStarStickers({ ...profile, stars: profile.stars + value }))
    },
    [updateActive]
  )

  const markLearned = useCallback(
    (key, topicId) => {
      if (!key) return
      const signature = topicId ? `${topicId}:${key}`.slice(0, 80) : ""
      updateActive(profile => {
        const now = Date.now()
        const learned = profile.learned[key] ? profile.learned : { ...profile.learned, [key]: 1 }
        const review =
          signature && !profile.review[signature]
            ? { ...profile.review, [signature]: { box: 1, due: now + 86400000, at: now, hits: 0, misses: 0 } }
            : profile.review
        if (currentMission(profile.mission, now).keys[key]) {
          return learned === profile.learned && review === profile.review
            ? profile
            : { ...profile, learned, review }
        }
        return bumpMission({ ...profile, learned, review }, mission => ({
          ...mission,
          keys: { ...mission.keys, [key]: 1 }
        }))
      })
    },
    [updateActive]
  )

  const finishTopic = useCallback(
    topicId => {
      if (!topicId) return
      updateActive(profile =>
        profile.topicsDone[topicId]
          ? profile
          : { ...profile, topicsDone: { ...profile.topicsDone, [topicId]: Date.now() } }
      )
    },
    [updateActive]
  )

  const unlockSticker = useCallback(
    id => {
      if (!id) return
      updateActive(profile =>
        profile.stickers[id] ? profile : { ...profile, stickers: { ...profile.stickers, [id]: Date.now() } }
      )
    },
    [updateActive]
  )

  const recordBest = useCallback(
    (gameId, score) => {
      if (!gameId) return
      updateActive(profile => {
        const current = profile.best[gameId] || 0
        if (score <= current) return profile
        return { ...profile, best: { ...profile.best, [gameId]: Math.round(score) } }
      })
    },
    [updateActive]
  )

  const recordMistake = useCallback(
    (topicId, key) => {
      if (!topicId || !key) return
      const signature = `${topicId}:${key}`.slice(0, 80)
      updateActive(profile => {
        const current = profile.mistakes[signature]
        const next = {
          ...profile.mistakes,
          [signature]: { count: ((current && current.count) || 0) + 1, at: Date.now() }
        }
        const keys = Object.keys(next)
        if (keys.length > MISTAKE_LIMIT) {
          keys
            .sort((a, b) => next[a].at - next[b].at)
            .slice(0, keys.length - MISTAKE_LIMIT)
            .forEach(old => delete next[old])
        }
        const now = Date.now()
        const previousReview = profile.review[signature] || { hits: 0, misses: 0 }
        const review = {
          ...profile.review,
          [signature]: {
            ...previousReview,
            box: 1,
            due: now,
            at: now,
            misses: (Number(previousReview.misses) || 0) + 1
          }
        }
        return { ...profile, mistakes: next, review }
      })
    },
    [updateActive]
  )

  /** Nilai satu kata ulangan: jawab benar menaikkan kotak, salah mengulang besok. */
  const reviewWord = useCallback(
    (signature, correct) => {
      if (!signature) return
      const now = Date.now()
      updateActive(profile =>
        bumpMission(
          { ...profile, review: { ...profile.review, [signature]: scheduleReview(profile.review[signature], correct, now) } },
          mission => ({ ...mission, reviews: mission.reviews + 1 }),
          now
        )
      )
    },
    [updateActive]
  )

  /** Tandai satu permainan selesai untuk misi harian. */
  const noteGame = useCallback(
    () => updateActive(profile => bumpMission(profile, mission => ({ ...mission, games: mission.games + 1 }))),
    [updateActive]
  )

  const forgetMistake = useCallback(
    signature => {
      if (!signature) return
      updateActive(profile => {
        if (!profile.mistakes[signature]) return profile
        const next = { ...profile.mistakes }
        delete next[signature]
        return { ...profile, mistakes: next }
      })
    },
    [updateActive]
  )

  const readStory = useCallback(
    storyId => {
      if (!storyId) return
      updateActive(profile =>
        profile.stories[storyId] ? profile : { ...profile, stories: { ...profile.stories, [storyId]: Date.now() } }
      )
    },
    [updateActive]
  )

  const setSetting = useCallback(
    (key, value) => updateActive(profile => ({ ...profile, settings: { ...profile.settings, [key]: value } })),
    [updateActive]
  )

  const setLastTopic = useCallback(
    topicId => updateActive(profile => ({ ...profile, lastTopic: topicId || "" })),
    [updateActive]
  )

  /** Simpan nilai terbaik latihan menulis satu huruf hijaiyah. */
  const saveWriting = useCallback(
    (id, score) => {
      if (!id) return
      const value = Math.max(0, Math.min(100, Math.round(Number(score) || 0)))
      if (!value) return
      updateActive(profile => {
        const previous = profile.writing[id]
        if (previous && previous.score >= value) return profile
        return {
          ...profile,
          writing: { ...profile.writing, [id]: { score: value, at: Date.now() } }
        }
      })
    },
    [updateActive]
  )

  /** Catat durasi pemakaian aplikasi (ms) ke profil aktif untuk laporan orang tua. */
  const addUsage = useCallback(
    ms => {
      const amount = Math.round(Number(ms) || 0)
      if (amount <= 0) return
      updateActive(profile => ({ ...profile, usage: addUsageEntry(profile.usage, amount) }))
    },
    [updateActive]
  )

  /** Ubah satu pengaturan batas waktu profil aktif. */
  const setLimit = useCallback(
    (key, value) => {
      updateActive(profile => ({
        ...profile,
        limits: normalizeLimits({ ...(profile.limits || {}), [key]: value })
      }))
    },
    [updateActive]
  )

  /** Ubah pengaturan batas waktu profil mana pun dari panel orang tua. */
  const setLimitFor = useCallback((id, key, value) => {
    setDocState(previous => {
      const profile = previous.profiles[id]
      if (!profile) return previous
      return {
        ...previous,
        profiles: {
          ...previous.profiles,
          [id]: { ...profile, limits: normalizeLimits({ ...(profile.limits || {}), [key]: value }) }
        }
      }
    })
  }, [])

  /** Tambahan waktu dari PIN orang tua, hanya berlaku hari ini. */
  const grantExtra = useCallback(
    minutes => {
      const amount = Math.max(1, Math.min(180, Math.round(Number(minutes) || 15)))
      updateActive(profile => {
        const limits = normalizeLimits(profile.limits)
        const today = dayKey()
        return {
          ...profile,
          limits: {
            ...limits,
            bonusDay: today,
            bonusMinutes: (limits.bonusDay === today ? limits.bonusMinutes : 0) + amount
          }
        }
      })
    },
    [updateActive]
  )

  /** Buka sementara batas jam belajar untuk hari ini. */
  const openNow = useCallback(
    () =>
      updateActive(profile => ({
        ...profile,
        limits: normalizeLimits({ ...(profile.limits || {}), bypassDay: dayKey() })
      })),
    [updateActive]
  )

  /** Kosongkan progres profil aktif, tetapi nama, avatar, dan batas waktunya dipertahankan. */
  const reset = useCallback(() => {
    updateActive(profile =>
      makeProfile(profile.id, profile.name, profile.avatar, {
        createdAt: profile.createdAt,
        resetAt: Date.now(),
        limits: profile.limits
      })
    )
  }, [updateActive])

  /** Ganti seluruh dokumen progres, mis. hasil penggabungan dengan data akun. */
  const replace = useCallback(value => setDocState(normalizeDoc(value)), [])

  const switchProfile = useCallback(id => {
    setDocState(previous => (previous.profiles[id] ? { ...previous, active: id } : previous))
  }, [])

  const addProfile = useCallback(({ name, avatar } = {}) => {
    const previous = docRef.current
    const count = Object.keys(previous.profiles).length
    if (count >= MAX_PROFILES) return null
    const id = newProfileId(previous.profiles)
    const profile = makeProfile(id, String(name || `Anak ${count + 1}`).slice(0, 20), avatar || "🐣")
    setDocState({
      active: id,
      profiles: { ...previous.profiles, [id]: profile }
    })
    return id
  }, [])

  const renameProfile = useCallback((id, name) => {
    const clean = String(name || "").trim().slice(0, 20)
    if (!id || !clean) return
    setDocState(previous => {
      const profile = previous.profiles[id]
      if (!profile || profile.name === clean) return previous
      return { ...previous, profiles: { ...previous.profiles, [id]: { ...profile, name: clean } } }
    })
  }, [])

  const setAvatar = useCallback((id, avatar) => {
    if (!id || !avatar) return
    setDocState(previous => {
      const profile = previous.profiles[id]
      if (!profile || profile.avatar === avatar) return previous
      return { ...previous, profiles: { ...previous.profiles, [id]: { ...profile, avatar } } }
    })
  }, [])

  const deleteProfile = useCallback(id => {
    const previous = docRef.current
    const ids = Object.keys(previous.profiles)
    if (!id || ids.length <= 1 || !previous.profiles[id]) return false
    const profiles = { ...previous.profiles }
    delete profiles[id]
    const active = id === previous.active ? Object.keys(profiles)[0] : previous.active
    setDocState({ active, profiles })
    return true
  }, [])

  const actions = useMemo(
    () => ({
      addStars,
      markLearned,
      finishTopic,
      unlockSticker,
      recordBest,
      recordMistake,
      reviewWord,
      noteGame,
      forgetMistake,
      readStory,
      setSetting,
      setLastTopic,
      saveWriting,
      addUsage,
      setLimit,
      setLimitFor,
      grantExtra,
      openNow,
      reset,
      replace
    }),
    [
      addStars,
      markLearned,
      finishTopic,
      unlockSticker,
      recordBest,
      recordMistake,
      reviewWord,
      noteGame,
      forgetMistake,
      readStory,
      setSetting,
      setLastTopic,
      saveWriting,
      addUsage,
      setLimit,
      setLimitFor,
      grantExtra,
      openNow,
      reset,
      replace
    ]
  )

  const profiles = useMemo(
    () =>
      Object.values(docState.profiles)
        .sort((a, b) => a.createdAt - b.createdAt)
        .map(profile => ({
          id: profile.id,
          name: profile.name,
          avatar: profile.avatar,
          stars: profile.stars,
          learned: Object.keys(profile.learned).length
        })),
    [docState.profiles]
  )

  const kids = docState.profiles[docState.active] || docState.profiles[Object.keys(docState.profiles)[0]]

  const value = useMemo(
    () => ({
      kids,
      doc: docState,
      ready,
      actions,
      profiles,
      activeId: docState.active,
      maxProfiles: MAX_PROFILES,
      addProfile,
      switchProfile,
      renameProfile,
      setAvatar,
      deleteProfile
    }),
    [
      kids,
      docState,
      ready,
      actions,
      profiles,
      addProfile,
      switchProfile,
      renameProfile,
      setAvatar,
      deleteProfile
    ]
  )

  return <KidsContext.Provider value={value}>{children}</KidsContext.Provider>
}

export function useKids() {
  const value = useContext(KidsContext)
  if (!value) throw new Error("useKids harus dipakai di dalam KidsProvider")
  return value
}
