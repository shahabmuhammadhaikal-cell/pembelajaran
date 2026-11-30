import { createAudioPlayer } from "expo-audio"

/**
 * Efek suara singkat untuk umpan balik permainan.
 * Pemutar dibuat sekali lalu dipakai ulang supaya ringan saat dipanggil berkali-kali.
 */
const SOURCES = {
  correct: require("../../assets/sounds/correct.wav"),
  match: require("../../assets/sounds/match.wav"),
  win: require("../../assets/sounds/win.wav")
}

const players = {}

function playerFor(name) {
  if (!(name in players)) {
    try {
      players[name] = createAudioPlayer(SOURCES[name])
    } catch {
      players[name] = null
    }
  }
  return players[name]
}

/** Mainkan efek suara; tidak melempar error bila audio tidak tersedia. */
export function playSfx(name) {
  const player = playerFor(name)
  if (!player) return
  try {
    Promise.resolve(player.seekTo(0))
      .then(() => player.play())
      .catch(() => {})
  } catch {
    try {
      player.play()
    } catch {
      /* abaikan: perangkat tanpa audio */
    }
  }
}
