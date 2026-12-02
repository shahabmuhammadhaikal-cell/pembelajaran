import { useEffect, useMemo, useState } from "react"
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native"
import { useRouter } from "expo-router"
import { Button, Card, Chip, ProgressBar, Screen, SectionTitle } from "../components/ui"
import { BrandMark } from "../components/BrandHeader"
import PinModal from "../components/PinModal"
import { useKids } from "../lib/progress"
import { loadParentPin, saveParentPin } from "../lib/parentLock"
import { hardWordsFrom } from "../lib/data"
import { dueCount, missionProgress } from "../lib/review"
import {
  HOUR_CHOICES,
  MINUTE_CHOICES,
  formatMinutes,
  learningReport,
  limitState,
  setTrackingPaused,
  windowLabel
} from "../lib/usage"
import { colors, radius, text } from "../lib/theme"

const hourLabel = hour => (hour === 24 ? "24.00" : `${String(hour).padStart(2, "0")}.00`)

export default function ParentScreen() {
  const router = useRouter()
  const { doc, activeId, actions } = useKids()
  const profiles = useMemo(
    () => Object.values(doc.profiles).sort((a, b) => a.createdAt - b.createdAt),
    [doc.profiles]
  )
  const [pin, setPin] = useState(null)
  const [checked, setChecked] = useState(false)
  const [unlocked, setUnlocked] = useState(false)
  const [pinOpen, setPinOpen] = useState(false)
  const [pinSetupOpen, setPinSetupOpen] = useState(false)
  const [pinSetupValue, setPinSetupValue] = useState("")
  const [pinSetupError, setPinSetupError] = useState("")
  const [selectedId, setSelectedId] = useState(activeId)

  // Waktu yang dihabiskan orang tua di panel ini bukan waktu belajar anak.
  useEffect(() => {
    setTrackingPaused(true)
    return () => setTrackingPaused(false)
  }, [])

  useEffect(() => {
    let cancelled = false
    loadParentPin()
      .then(value => {
        if (cancelled) return
        setPin(value || null)
        setChecked(true)
        if (value) setPinOpen(true)
        else setUnlocked(true)
      })
      .catch(() => {
        if (cancelled) return
        setChecked(true)
        setUnlocked(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  /** Batas waktu tanpa PIN tidak akan bisa dibuka orang tua; minta PIN dulu. */
  const enableLimits = () => {
    if (!profile) return
    if (pin) {
      actions.setLimitFor(profile.id, "enabled", true)
      return
    }
    setPinSetupValue("")
    setPinSetupError("")
    setPinSetupOpen(true)
  }

  const confirmPinSetup = async () => {
    const value = pinSetupValue.trim()
    if (!/^\d{4}$/.test(value)) {
      setPinSetupError("PIN harus 4 angka.")
      return
    }
    await saveParentPin(value)
    setPin(value)
    setPinSetupOpen(false)
    if (profile) actions.setLimitFor(profile.id, "enabled", true)
  }

  const profile = doc.profiles[selectedId] || doc.profiles[activeId] || profiles[0]
  const report = useMemo(() => learningReport(profile), [profile])
  const state = useMemo(() => limitState(profile), [profile])
  const tasks = useMemo(() => missionProgress(profile.mission), [profile.mission])
  const due = useMemo(() => dueCount(profile.review), [profile.review])
  const hardWords = useMemo(() => hardWordsFrom(profile.mistakes).slice(0, 6), [profile.mistakes])
  const limits = state.limits
  const maxMinutes = Math.max(1, ...report.days.map(day => day.minutes))

  if (!checked) {
    return (
      <Screen>
        <Text style={text.muted}>Memuat panel orang tua…</Text>
      </Screen>
    )
  }

  if (!unlocked) {
    return (
      <Screen>
        <BrandMark />
        <Card style={styles.lockCard}>
          <Text style={styles.lockEmoji}>🔒</Text>
          <Text style={text.h2}>Panel orang tua terkunci</Text>
          <Text style={[text.muted, styles.center]}>
            Masukkan PIN 4 angka untuk melihat laporan dan mengatur batas waktu belajar.
          </Text>
          <Button label="Masukkan PIN" onPress={() => setPinOpen(true)} />
          <Button label="← Kembali" variant="ghost" onPress={() => router.back()} />
        </Card>
        <PinModal
          visible={pinOpen}
          title="PIN orang tua"
          subtitle="Masukkan PIN untuk membuka panel."
          onCancel={() => {
            setPinOpen(false)
            router.back()
          }}
          onSubmit={async entered => {
            if (entered !== pin) return false
            setPinOpen(false)
            setUnlocked(true)
            return true
          }}
        />
      </Screen>
    )
  }

  return (
    <Screen>
      <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Kembali" style={styles.back}>
        <Text style={styles.backText}>← Kembali</Text>
      </Pressable>
      <BrandMark />

      <SectionTitle emoji="👨‍👩‍👧" title="Panel orang tua" subtitle="laporan & batas waktu" />

      <View style={styles.childRow}>
        {profiles.map(child => (
          <Chip
            key={child.id}
            label={`${child.avatar} ${child.name}`}
            active={child.id === (profile && profile.id)}
            onPress={() => setSelectedId(child.id)}
          />
        ))}
      </View>

      <Card style={styles.todayCard}>
        <View style={styles.rowBetween}>
          <Text style={text.h3}>⏳ Hari ini</Text>
          <Text style={styles.todayValue}>
            {formatMinutes(state.usedMs)}
            {state.quotaMs ? ` / ${formatMinutes(state.quotaMs)}` : " · tanpa batas"}
          </Text>
        </View>
        <ProgressBar
          percent={state.quotaMs ? Math.min(100, Math.round((state.usedMs / state.quotaMs) * 100)) : 0}
          color={state.usedMs >= state.quotaMs && state.quotaMs ? colors.red : colors.blue}
        />
        <Text style={text.muted}>
          Jam belajar: {windowLabel(limits)}
          {limits.enabled ? "" : " · batas waktu belum aktif"}
        </Text>
        {state.bonusMinutes ? (
          <Text style={text.muted}>Tambahan dari PIN hari ini: {state.bonusMinutes} mnt</Text>
        ) : null}
      </Card>

      <View style={styles.grid}>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{formatMinutes(report.totalMs)}</Text>
          <Text style={styles.statLabel}>7 hari terakhir</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{formatMinutes(report.averageMs)}</Text>
          <Text style={styles.statLabel}>rata-rata/hari</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{report.accuracy}%</Text>
          <Text style={styles.statLabel}>akurasi ulangan</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{report.learned}</Text>
          <Text style={styles.statLabel}>kata dikuasai</Text>
        </View>
      </View>

      <SectionTitle emoji="📅" title="Waktu belajar 7 hari" subtitle={`${report.activeDays} hari aktif`} />
      <Card style={styles.chartCard}>
        {report.days.map(day => (
          <View key={day.key} style={styles.dayRow}>
            <Text style={[styles.dayLabel, day.today && styles.dayToday]}>{day.today ? "Hari ini" : day.label}</Text>
            <View style={styles.dayBar}>
              <ProgressBar
                percent={Math.round((day.minutes / maxMinutes) * 100)}
                color={day.today ? colors.orange : colors.blue}
                height={10}
              />
            </View>
            <Text style={styles.dayValue}>{day.minutes ? `${day.minutes}m` : "–"}</Text>
          </View>
        ))}
        <Text style={text.muted}>
          {report.streak > 0 ? `🔥 ${report.streak} hari berturut-turut belajar.` : "Belum ada hari berturut-turut."}
        </Text>
      </Card>

      <SectionTitle emoji="🎯" title="Misi hari ini" />
      <Card style={styles.listCard}>
        {tasks.map(task => (
          <View key={task.id} style={styles.taskRow}>
            <Text style={styles.taskTick}>{task.done ? "✅" : task.emoji}</Text>
            <Text style={styles.taskLabel}>{task.label}</Text>
            <Text style={styles.taskValue}>
              {task.value}/{task.target}
            </Text>
          </View>
        ))}
      </Card>

      <SectionTitle emoji="🔁" title="Perlu perhatian" subtitle={`${due} kata siap diulang`} />
      <Card style={styles.listCard}>
        {hardWords.length ? (
          <View style={styles.chips}>
            {hardWords.map(word => (
              <Text key={word.signature} style={styles.hardChip}>
                {word.emoji} {word[profile.settings.lang] || word.en} ×{word.count}
              </Text>
            ))}
          </View>
        ) : (
          <Text style={text.muted}>Belum ada kata yang sering salah. Bagus!</Text>
        )}
        <Text style={text.muted}>
          {report.mistakes} kata tercatat sulit · {report.stories} cerita dibaca
        </Text>
      </Card>

      <SectionTitle emoji="⏱️" title="Batas waktu belajar" subtitle="berlaku untuk anak ini" />
      <Card style={styles.settings}>
        <Text style={text.label}>Batas waktu</Text>
        <View style={styles.chips}>
          <Chip label="Aktif" active={limits.enabled} onPress={enableLimits} />
          <Chip
            label="Nonaktif"
            active={!limits.enabled}
            onPress={() => actions.setLimitFor(profile.id, "enabled", false)}
          />
        </View>

        <Text style={text.label}>Batas per hari</Text>
        <View style={styles.chips}>
          {MINUTE_CHOICES.map(minutes => (
            <Chip
              key={minutes}
              label={minutes ? `${minutes} mnt` : "Tanpa batas"}
              active={limits.minutes === minutes}
              onPress={() => actions.setLimitFor(profile.id, "minutes", minutes)}
            />
          ))}
        </View>

        <Text style={text.label}>Jam mulai</Text>
        <View style={styles.chips}>
          {HOUR_CHOICES.filter(hour => hour < 24).map(hour => (
            <Chip
              key={`start-${hour}`}
              label={hourLabel(hour)}
              active={limits.startHour === hour}
              onPress={() => actions.setLimitFor(profile.id, "startHour", hour)}
            />
          ))}
        </View>

        <Text style={text.label}>Jam selesai</Text>
        <View style={styles.chips}>
          {HOUR_CHOICES.filter(hour => hour > 0).map(hour => (
            <Chip
              key={`end-${hour}`}
              label={hourLabel(hour)}
              active={limits.endHour === hour}
              onPress={() => actions.setLimitFor(profile.id, "endHour", hour)}
            />
          ))}
        </View>

        {limits.enabled && !pin ? (
          <Text style={styles.warning}>
            ⚠️ Batas waktu aktif tapi PIN belum diatur. Atur PIN supaya orang tua tetap bisa membuka
            layar kunci.
          </Text>
        ) : null}

        <Text style={text.muted}>
          Anak melihat layar kunci saat batas tercapai. PIN orang tua bisa menambah 15 menit atau
          membuka jam belajar untuk hari itu.
        </Text>
      </Card>

      <Modal
        visible={pinSetupOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPinSetupOpen(false)}
      >
        <View style={styles.backdrop}>
          <Card style={styles.pinCard}>
            <Text style={text.h3}>Atur PIN orang tua</Text>
            <Text style={text.muted}>
              Batas waktu butuh PIN supaya hanya orang tua yang bisa menambah waktu belajar. Masukkan 4
              angka.
            </Text>
            <TextInput
              value={pinSetupValue}
              onChangeText={t => setPinSetupValue(t.replace(/[^0-9]/g, "").slice(0, 4))}
              placeholder="••••"
              placeholderTextColor="#a79bbb"
              keyboardType="number-pad"
              secureTextEntry
              maxLength={4}
              style={styles.input}
              autoFocus
            />
            {pinSetupError ? <Text style={styles.warning}>{pinSetupError}</Text> : null}
            <View style={styles.row}>
              <Button label="Batal" variant="ghost" onPress={() => setPinSetupOpen(false)} style={styles.grow} />
              <Button label="Simpan & aktifkan" onPress={confirmPinSetup} style={styles.grow} />
            </View>
          </Card>
        </View>
      </Modal>

      <Text style={[text.muted, styles.note]}>
        Waktu dihitung otomatis saat aplikasi dipakai. Data hanya tersimpan di perangkat ini.
      </Text>
    </Screen>
  )
}

const styles = StyleSheet.create({
  back: { alignSelf: "flex-start", paddingVertical: 6 },
  backText: { fontSize: 13, fontWeight: "800", color: colors.blue },
  lockCard: { gap: 10, alignItems: "center", paddingVertical: 24 },
  lockEmoji: { fontSize: 46 },
  center: { textAlign: "center" },
  childRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  todayCard: { gap: 8 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  todayValue: { fontSize: 13, fontWeight: "800", color: colors.ink },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  stat: {
    flexBasis: "47%",
    flexGrow: 1,
    gap: 2,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: "#fff",
    borderWidth: 2,
    borderColor: colors.line
  },
  statValue: { fontSize: 16, fontWeight: "800", color: colors.ink },
  statLabel: { fontSize: 10, fontWeight: "800", color: colors.muted, textTransform: "uppercase" },
  chartCard: { gap: 8 },
  dayRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  dayLabel: { width: 58, fontSize: 11.5, fontWeight: "800", color: colors.muted },
  dayToday: { color: colors.orange },
  dayBar: { flex: 1 },
  dayValue: { width: 38, textAlign: "right", fontSize: 11.5, fontWeight: "800", color: colors.ink },
  listCard: { gap: 8 },
  taskRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  taskTick: { fontSize: 16 },
  taskLabel: { flex: 1, fontSize: 12.5, fontWeight: "700", color: colors.ink },
  taskValue: { fontSize: 11, fontWeight: "800", color: colors.muted },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  hardChip: {
    fontSize: 12,
    fontWeight: "800",
    color: colors.ink,
    backgroundColor: "#fff",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: "#ffd6dd",
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  settings: { gap: 8 },
  warning: {
    fontSize: 13,
    fontWeight: "700",
    color: "#b93b5b",
    backgroundColor: "#fff2f5",
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: "#ffc7d5",
    padding: 10
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(20, 20, 40, 0.45)",
    justifyContent: "center",
    padding: 20
  },
  pinCard: { gap: 10 },
  input: {
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: "#fff",
    paddingHorizontal: 14,
    fontSize: 20,
    fontWeight: "800",
    color: colors.ink,
    textAlign: "center",
    letterSpacing: 6
  },
  row: { flexDirection: "row", gap: 8 },
  grow: { flex: 1 },
  note: { textAlign: "center" }
})
