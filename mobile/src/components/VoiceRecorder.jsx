import { useEffect, useRef, useState } from "react"
import { Modal, StyleSheet, Text, View } from "react-native"
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState
} from "expo-audio"
import { Button, Card } from "./ui"
import { colors, radius, text } from "../lib/theme"

const MAX_SECONDS = 45
const MAX_MS = MAX_SECONDS * 1000

/**
 * Perekam suara sederhana untuk orang tua: mulai, selesai, lalu simpan.
 * Modal memakai expo-audio dan otomatis berhenti di batas durasi.
 */
export default function VoiceRecorder({ visible, label, hint, onCancel, onSave }) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY)
  const status = useAudioRecorderState(recorder, 200)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const stopRef = useRef(null)
  const savingRef = useRef(false)

  useEffect(() => {
    if (!visible) return
    setError("")
    setBusy(false)
    savingRef.current = false
  }, [visible])

  // Lepaskan mikrofon saat modal ditutup paksa.
  useEffect(() => {
    if (visible) return
    savingRef.current = false
    if (recorder.isRecording) recorder.stop().catch(() => {})
    setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible])

  const start = async () => {
    setBusy(true)
    setError("")
    try {
      const permission = await requestRecordingPermissionsAsync()
      if (!permission.granted) {
        setError("Izin mikrofon ditolak. Aktifkan izin mikrofon untuk aplikasi ini di pengaturan HP.")
        return
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true })
      await recorder.prepareToRecordAsync()
      recorder.record()
    } catch {
      setError("Mikrofon tidak bisa dipakai. Tutup aplikasi lain lalu coba lagi.")
    } finally {
      setBusy(false)
    }
  }

  const stop = async discard => {
    if (savingRef.current) return
    savingRef.current = true
    setBusy(true)
    setError("")
    try {
      await recorder.stop()
      setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {})
      const uri = recorder.uri
      const duration = status.durationMillis
      if (discard || !uri || duration < 600) {
        onCancel()
        return
      }
      await onSave({ uri, durationMs: duration })
    } catch {
      setError("Rekaman gagal disimpan. Coba lagi.")
    } finally {
      setBusy(false)
      savingRef.current = false
    }
  }

  stopRef.current = stop

  // Berhenti sendiri saat batas durasi tercapai.
  useEffect(() => {
    if (!visible || !status.isRecording) return
    if (status.durationMillis < MAX_MS) return
    if (stopRef.current) stopRef.current(false)
  }, [visible, status.isRecording, status.durationMillis])

  const seconds = Math.min(MAX_SECONDS, Math.round(status.durationMillis / 1000))

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => stop(true)}>
      <View style={styles.backdrop}>
        <Card style={styles.card}>
          <Text style={text.h3}>🎙 Rekam suara</Text>
          <Text style={text.muted}>{label}</Text>
          {hint ? <Text style={styles.hint}>{hint}</Text> : null}

          <View style={styles.timerBox}>
            <Text style={styles.timer}>{String(Math.floor(seconds / 60)).padStart(1, "0")}:{String(seconds % 60).padStart(2, "0")}</Text>
            <Text style={styles.timerNote}>
              {status.isRecording ? "Sedang merekam…" : `Maksimal ${MAX_SECONDS} detik`}
            </Text>
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          {status.isRecording ? (
            <Button label={busy ? "Menyimpan…" : "⏹ Selesai & simpan"} onPress={() => stop(false)} disabled={busy} />
          ) : (
            <Button label={busy ? "Menyiapkan mikrofon…" : "🎙 Mulai rekam"} onPress={start} disabled={busy} />
          )}
          <Button
            label={status.isRecording ? "Batalkan rekaman" : "Tutup"}
            variant="ghost"
            onPress={() => stop(true)}
            disabled={busy}
          />
          <Text style={[text.muted, styles.note]}>
            Rekaman disimpan di perangkat ini saja, per profil anak. Bila belum ada rekaman, aplikasi
            memakai suara otomatis (TTS).
          </Text>
        </Card>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(20, 20, 40, 0.45)",
    justifyContent: "center",
    padding: 20
  },
  card: { gap: 10 },
  hint: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.blue,
    backgroundColor: colors.softBlue,
    borderRadius: radius.md,
    padding: 10
  },
  timerBox: {
    alignItems: "center",
    gap: 2,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: "#fff"
  },
  timer: { fontSize: 34, fontWeight: "800", color: colors.ink, letterSpacing: 2 },
  timerNote: { fontSize: 11, fontWeight: "800", color: colors.muted },
  error: {
    fontSize: 13,
    fontWeight: "700",
    color: "#b93b5b",
    backgroundColor: "#fff2f5",
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: "#ffc7d5",
    padding: 10
  },
  note: { textAlign: "center" }
})
