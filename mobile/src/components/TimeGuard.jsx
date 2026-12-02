import { useEffect, useRef, useState } from "react"
import { AppState, Modal, StyleSheet, Text, View } from "react-native"
import { Button } from "./ui"
import PinModal from "./PinModal"
import { useKids } from "../lib/progress"
import { loadParentPin } from "../lib/parentLock"
import { formatMinutes, isTrackingPaused, limitMessage, limitState } from "../lib/usage"
import { colors, radius, text } from "../lib/theme"

const TICK_MS = 20000
const PIN_UNLOCK_MINUTES = 15

/**
 * Mencatat waktu belajar selama aplikasi aktif dan mengunci layar bila
 * batas harian atau jam belajar orang tua sudah terlewati.
 */
export default function TimeGuard() {
  const { kids, actions } = useKids()
  const [now, setNow] = useState(Date.now())
  const [pin, setPin] = useState(null)
  const [pinOpen, setPinOpen] = useState(false)
  const lastTick = useRef(Date.now())
  const kidsRef = useRef(kids)
  const actionsRef = useRef(actions)
  kidsRef.current = kids
  actionsRef.current = actions

  useEffect(() => {
    loadParentPin().then(setPin).catch(() => {})
  }, [])

  useEffect(() => {
    const subscription = AppState.addEventListener("change", () => {
      lastTick.current = Date.now()
    })
    return () => subscription.remove()
  }, [])

  useEffect(() => {
    const timer = setInterval(() => {
      const current = Date.now()
      const elapsed = Math.min(Math.max(0, current - lastTick.current), TICK_MS * 2)
      lastTick.current = current
      if (AppState.currentState !== "active" || isTrackingPaused()) return
      if (limitState(kidsRef.current, current).blocked) {
        // Tetap perbarui waktu supaya layar kunci muncul saat batas/jam terlewati.
        setNow(current)
        return
      }
      actionsRef.current.addUsage(elapsed)
      setNow(current)
    }, TICK_MS)
    return () => clearInterval(timer)
  }, [])

  const state = limitState(kids, now)
  const visible = state.blocked && !isTrackingPaused()

  // PIN bisa diatur setelah aplikasi dibuka; muat ulang saat layar kunci tampil.
  useEffect(() => {
    if (!visible) return
    let cancelled = false
    loadParentPin()
      .then(value => {
        if (!cancelled) setPin(value || null)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [visible])

  const grantTime = () => {
    if (!state.blocked) return
    if (state.reason === "clock") actions.openNow()
    else actions.grantExtra(PIN_UNLOCK_MINUTES)
    lastTick.current = Date.now()
    setNow(Date.now())
  }

  return (
    <>
      <Modal visible={visible} animationType="fade" transparent={false} onRequestClose={() => {}}>
        <View style={styles.screen}>
          <Text style={styles.emoji}>{state.reason === "clock" ? "🌙" : "⏰"}</Text>
          <Text style={styles.title}>
            {state.reason === "clock" ? "Belum waktunya belajar" : "Waktu belajar selesai"}
          </Text>
          <Text style={styles.message}>{limitMessage(state)}</Text>

          <View style={styles.summary}>
            <Text style={styles.summaryText}>Hari ini sudah belajar {formatMinutes(state.usedMs)}</Text>
            {state.quotaMs ? (
              <Text style={styles.summaryText}>Batas hari ini {formatMinutes(state.quotaMs)}</Text>
            ) : null}
          </View>

          <Text style={styles.hint}>Bintang dan progresmu tersimpan. Sampai jumpa lagi ya! 👋</Text>

          {pin ? (
            <Button
              label="🔒 Buka dengan PIN orang tua"
              variant="ghost"
              onPress={() => setPinOpen(true)}
            />
          ) : (
            <Text style={styles.lockHint}>
              🔐 Minta orang tua mengatur PIN di Profil → Kunci orang tua untuk membuka layar ini.
            </Text>
          )}
        </View>
      </Modal>

      <PinModal
        visible={pinOpen}
        title="PIN orang tua"
        subtitle={`Masukkan PIN untuk menambah ${PIN_UNLOCK_MINUTES} menit.`}
        onCancel={() => setPinOpen(false)}
        onSubmit={async entered => {
          if (entered !== pin) return false
          setPinOpen(false)
          grantTime()
          return true
        }}
      />
    </>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    paddingHorizontal: 28,
    paddingVertical: 40,
    backgroundColor: colors.bg
  },
  emoji: { fontSize: 72 },
  title: { ...text.h1, textAlign: "center" },
  message: { ...text.body, textAlign: "center", color: colors.muted },
  summary: {
    gap: 4,
    alignSelf: "stretch",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: radius.lg,
    backgroundColor: "#fff",
    borderWidth: 2,
    borderColor: colors.line
  },
  summaryText: { fontSize: 14, fontWeight: "800", color: colors.ink },
  hint: { ...text.muted, textAlign: "center" },
  lockHint: {
    ...text.muted,
    textAlign: "center",
    backgroundColor: "#fff",
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.line,
    padding: 12
  }
})
