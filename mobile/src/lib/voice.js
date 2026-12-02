import AsyncStorage from "@react-native-async-storage/async-storage"
import { createAudioPlayer } from "expo-audio"
import * as FileSystem from "expo-file-system/legacy"
import { speakWord, stopSpeaking } from "./speech"

/**
 * Rekaman suara orang tua untuk kata dan cerita.
 * Berkas disimpan lokal di dokumen aplikasi, peta rekaman disimpan per profil
 * di AsyncStorage. Semua pemutaran jatuh ke TTS bila rekaman belum ada.
 */
const KEY = "pembelajar-mobile-voice-v1"
const FOLDER = FileSystem.documentDirectory ? `${FileSystem.documentDirectory}voice/` : ""

function emptyGroups() {
  return { words: {}, stories: {} }
}

function cleanEntry(value) {
  if (!value || typeof value !== "object") return null
  const file = typeof value.file === "string" ? value.file : ""
  if (!file || !file.startsWith("voice/")) return null
  return { file, at: Number(value.at) || 0 }
}

function cleanMap(value) {
  const out = {}
  for (const [profileId, groups] of Object.entries(value || {})) {
    if (!groups || typeof groups !== "object") continue
    const words = {}
    const stories = {}
    for (const [id, entry] of Object.entries(groups.words || {})) {
      const clean = cleanEntry(entry)
      if (clean) words[id] = clean
    }
    for (const [id, entry] of Object.entries(groups.stories || {})) {
      const clean = cleanEntry(entry)
      if (clean) stories[id] = clean
    }
    if (Object.keys(words).length || Object.keys(stories).length) out[profileId] = { words, stories }
  }
  return out
}

let mapCache = null
let mapPromise = null

/** Muat peta rekaman sekali, lalu pakai cache di memori. */
export async function loadVoiceMap() {
  if (mapCache) return mapCache
  if (!mapPromise) {
    mapPromise = AsyncStorage.getItem(KEY)
      .then(raw => cleanMap(raw ? JSON.parse(raw) : {}))
      .catch(() => ({}))
      .then(map => {
        mapCache = map
        mapPromise = null
        return map
      })
  }
  return mapPromise
}

async function persist(map) {
  mapCache = map
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(map))
  } catch {
    /* penyimpanan penuh: rekaman tetap ada di berkas */
  }
}

/** URI yang bisa diputar dari entri rekaman tersimpan. */
export function voiceFileUri(entry) {
  if (!entry || !entry.file || !FileSystem.documentDirectory) return null
  return FileSystem.documentDirectory + entry.file
}

const safePart = value => String(value || "").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 60)

/** Salin rekaman sementara ke dokumen aplikasi dan catat untuk profil ini. */
export async function saveVoiceRecording(kind, id, profileId, tempUri) {
  if (!FOLDER || !tempUri || !id || !profileId) return null
  const folder = `${FOLDER}${safePart(profileId)}/`
  try {
    await FileSystem.makeDirectoryAsync(folder, { intermediates: true })
  } catch {
    /* folder sudah ada */
  }
  const extension = (String(tempUri).match(/\.[a-z0-9]+$/i) || [".m4a"])[0]
  const relative = `voice/${safePart(profileId)}/${kind}-${safePart(id)}${extension}`
  const target = FileSystem.documentDirectory + relative
  await FileSystem.copyAsync({ from: tempUri, to: target })

  const map = await loadVoiceMap()
  const groups = map[profileId] || emptyGroups()
  const nextKind = { ...(groups[kind] || {}) }
  const previous = nextKind[id]
  if (previous && previous.file !== relative) {
    await FileSystem.deleteAsync(FileSystem.documentDirectory + previous.file, { idempotent: true }).catch(() => {})
  }
  nextKind[id] = { file: relative, at: Date.now() }
  await persist({ ...map, [profileId]: { ...groups, [kind]: nextKind } })
  return target
}

export async function deleteVoiceRecording(kind, id, profileId) {
  const map = await loadVoiceMap()
  const groups = map[profileId]
  const entry = groups && groups[kind] && groups[kind][id]
  if (!entry) return false
  const nextKind = { ...(groups[kind] || {}) }
  delete nextKind[id]
  if (entry.file && FileSystem.documentDirectory) {
    await FileSystem.deleteAsync(FileSystem.documentDirectory + entry.file, { idempotent: true }).catch(() => {})
  }
  await persist({ ...map, [profileId]: { ...groups, [kind]: nextKind } })
  return true
}

/** Entri rekaman ("words"/"stories") untuk profil, atau null. */
export async function voiceEntry(kind, id, profileId) {
  if (!id || !profileId) return null
  const map = await loadVoiceMap()
  const groups = map[profileId]
  const entry = groups && groups[kind] && groups[kind][id]
  return entry ? { ...entry, uri: voiceFileUri(entry) } : null
}

export async function voiceCounts(profileId) {
  const map = await loadVoiceMap()
  const groups = map[profileId] || emptyGroups()
  return {
    words: Object.keys(groups.words || {}).length,
    stories: Object.keys(groups.stories || {}).length
  }
}

/* ---------- Pemutaran ---------- */

let player = null
let playerUri = ""

/** Hentikan rekaman yang sedang diputar. */
export function stopVoiceAudio() {
  if (!player) return
  try {
    player.pause()
    Promise.resolve(player.seekTo(0)).catch(() => {})
  } catch {
    /* abaikan */
  }
}

/** Putar berkas rekaman; mengganti pemutar bila sumbernya berbeda. */
export function playVoiceUri(uri) {
  if (!uri) return false
  try {
    if (!player || playerUri !== uri) {
      if (player) {
        try {
          player.remove()
        } catch {
          /* abaikan */
        }
      }
      player = createAudioPlayer({ uri })
      playerUri = uri
    }
    Promise.resolve(player.seekTo(0))
      .then(() => player.play())
      .catch(() => {
        try {
          player.play()
        } catch {
          /* perangkat tanpa audio */
        }
      })
    return true
  } catch {
    return false
  }
}

/**
 * Putar kata: rekaman orang tua bila tersedia, kalau tidak TTS.
 * Mengembalikan true bila rekaman yang diputar.
 */
export async function playWordAudio(item, lang = "id", profileId, options = {}) {
  if (!item || options.enabled === false) return false
  if (profileId) {
    const entry = await voiceEntry("words", item.key, profileId)
    if (entry && entry.uri) {
      stopSpeaking()
      return playVoiceUri(entry.uri)
    }
  }
  speakWord(item, lang, options)
  return false
}


