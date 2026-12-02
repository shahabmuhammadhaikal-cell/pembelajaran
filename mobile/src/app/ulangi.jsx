import { useCallback, useEffect, useRef, useState } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
import { useRouter } from "expo-router"
import { Button, Card, ProgressBar, Screen } from "../components/ui"
import { BrandMark } from "../components/BrandHeader"
import { useKids } from "../lib/progress"
import { REVIEW_LIMIT, dueWords } from "../lib/review"
import { playSfx } from "../lib/sfx"
import { stopSpeaking } from "../lib/speech"
import { playWordAudio, stopVoiceAudio } from "../lib/voice"
import { colors, radius, text } from "../lib/theme"

const LANG_LABEL = { id: "Indonesia", en: "Inggris", ar: "Arab" }

/** Ulangi kata yang sudah waktunya diulang (pengulangan berjarak). */
export default function ReviewScreen() {
  const router = useRouter()
  const { kids, actions, activeId } = useKids()
  const lang = kids.settings.lang || "id"
  const sound = kids.settings.sound !== false
  const slow = kids.settings.slow === true

  // Ambil daftar sekali saat layar dibuka supaya kartu tidak berubah di tengah jalan.
  const wordsRef = useRef(null)
  if (!wordsRef.current) wordsRef.current = dueWords(kids.review, Date.now(), REVIEW_LIMIT)
  const words = wordsRef.current

  const [index, setIndex] = useState(0)
  const [remembered, setRemembered] = useState(0)
  const [done, setDone] = useState(false)

  useEffect(() => () => stopVoiceAudio(), [])

  const word = words[index]
  const secondary = word ? ["id", "en", "ar"].filter(code => code !== lang && word[code]) : []

  const rate = useCallback(
    correct => {
      const current = words[index]
      if (!current) return
      stopSpeaking()
      actions.reviewWord(current.signature, correct)
      if (correct) setRemembered(value => value + 1)
      if (sound && correct) playSfx("correct")
      if (index + 1 >= words.length) {
        actions.addStars(2)
        if (sound) playSfx("win")
        setDone(true)
        return
      }
      setIndex(value => value + 1)
    },
    [actions, index, sound, words]
  )

  if (!words.length) {
    return (
      <Screen>
        <BrandMark style={styles.markTop} />
        <Card style={styles.emptyCard}>
          <Text style={styles.emptyEmoji}>✅</Text>
          <Text style={text.h2}>Tidak ada kata untuk diulang</Text>
          <Text style={[text.muted, styles.center]}>
            Semua kata sudah diulang sesuai jadwal. Belajar topik baru dulu, nanti kata yang
            perlu diulang muncul di sini.
          </Text>
          <Button label="Pilih topik belajar" onPress={() => router.replace("/")} />
          <Button label="Kembali" variant="ghost" onPress={() => router.back()} />
        </Card>
      </Screen>
    )
  }

  if (done) {
    return (
      <Screen>
        <BrandMark style={styles.markTop} />
        <Card style={styles.resultCard}>
          <Text style={styles.emptyEmoji}>🎉</Text>
          <Text style={text.h1}>Ulangan selesai!</Text>
          <Text style={[text.muted, styles.center]}>
            Kamu hafal {remembered} dari {words.length} kata. Kata yang masih lupa akan muncul
            lagi besok.
          </Text>
          <Text style={styles.stars}>⭐⭐</Text>
          <Button label="Kembali ke beranda" onPress={() => router.back()} />
        </Card>
      </Screen>
    )
  }

  return (
    <Screen>
      <View style={styles.head}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Kembali">
          <Text style={styles.back}>← Kembali</Text>
        </Pressable>
        <Text style={styles.title}>🔁 Ulang kata</Text>
        <Text style={styles.counter}>
          {index + 1}/{words.length}
        </Text>
      </View>

      <BrandMark />

      <ProgressBar percent={Math.round((index / words.length) * 100)} color={colors.purple} />

      <Card style={styles.card}>
        <Text style={styles.kicker}>Kotak {word.box} · {word.topicLabel}</Text>
        <Pressable
          onPress={() => playWordAudio(word, lang, activeId, { slow })}
          accessibilityRole="button"
          accessibilityLabel="Dengarkan kata"
        >
          <Text style={styles.emoji}>{word.emoji || "🔤"}</Text>
        </Pressable>

        <Text style={[styles.wordText, lang === "ar" && styles.arabic]}>{word[lang] || word.en}</Text>
        {lang !== "ar" && word.tr ? <Text style={styles.tr}>{word.tr}</Text> : null}

        {secondary.map(code => (
          <Text key={code} style={styles.secondary}>
            <Text style={styles.tag}>{LANG_LABEL[code]}</Text>{" "}
            <Text style={code === "ar" ? styles.arabicSmall : undefined}>{word[code]}</Text>
          </Text>
        ))}

        <Button label="🔊 Dengar" size="sm" variant="ghost" onPress={() => playWordAudio(word, lang, activeId, { slow })} />
      </Card>

      <Text style={[text.muted, styles.hint]}>Masih ingat kata ini?</Text>
      <View style={styles.actions}>
        <Button label="😕 Masih lupa" variant="ghost" onPress={() => rate(false)} />
        <Button label="😀 Sudah hafal" onPress={() => rate(true)} />
      </View>
      <Text style={[text.muted, styles.hint]}>
        Kata yang sudah hafal muncul lagi lebih lama, kata yang lupa diulang besok.
      </Text>
    </Screen>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  back: { fontSize: 14, fontWeight: "800", color: colors.blue },
  title: { flex: 1, textAlign: "center", fontSize: 16, fontWeight: "800", color: colors.ink },
  counter: { fontSize: 12, fontWeight: "800", color: colors.muted },
  markTop: { marginBottom: 4 },
  card: { gap: 8, alignItems: "center" },
  kicker: {
    alignSelf: "flex-start",
    fontSize: 10,
    fontWeight: "800",
    color: colors.purple,
    backgroundColor: "#f3ebff",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    textTransform: "uppercase"
  },
  emoji: { fontSize: 110, lineHeight: 130, textAlign: "center" },
  wordText: { fontSize: 30, fontWeight: "800", color: colors.ink, textAlign: "center" },
  arabic: { textAlign: "center", writingDirection: "rtl" },
  arabicSmall: { writingDirection: "rtl" },
  tr: { fontSize: 14, fontStyle: "italic", color: colors.muted },
  secondary: { fontSize: 14, color: colors.ink, textAlign: "center" },
  tag: {
    fontSize: 10,
    fontWeight: "800",
    color: colors.muted,
    backgroundColor: "#f1ecfb",
    paddingHorizontal: 6,
    borderRadius: radius.pill
  },
  hint: { textAlign: "center" },
  actions: { flexDirection: "row", justifyContent: "center", gap: 10 },
  emptyCard: { gap: 10, alignItems: "center", marginTop: 20 },
  resultCard: { gap: 10, alignItems: "center", marginTop: 20 },
  emptyEmoji: { fontSize: 60 },
  stars: { fontSize: 24 },
  center: { textAlign: "center" }
})
