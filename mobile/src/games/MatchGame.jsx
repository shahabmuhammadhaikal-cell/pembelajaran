import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from "react-native"
import { Button, Card, ProgressBar } from "../components/ui"
import { BrandMark } from "../components/BrandHeader"
import { PLAY_ITEMS, shuffle } from "../lib/data"
import { playSfx } from "../lib/sfx"
import { stopSpeaking } from "../lib/speech"
import { playWordAudio, stopVoiceAudio } from "../lib/voice"
import { colors, radius, text } from "../lib/theme"

const PAIR_COUNT = { short: 4, normal: 5, long: 6 }

/** Ambil beberapa kata bergambar yang unik untuk dijadikan pasangan kartu. */
function buildDeck(count, lang) {
  const seenWord = new Set()
  const targets = []
  for (const entry of shuffle(PLAY_ITEMS)) {
    const text = String(entry[lang] || entry.en || "").toLowerCase()
    if (!entry.emoji || !text || seenWord.has(text)) continue
    seenWord.add(text)
    targets.push(entry)
    if (targets.length === count) break
  }
  const cards = []
  targets.forEach((entry, position) => {
    cards.push({ id: `emoji-${position}`, pair: position, kind: "emoji", entry })
    cards.push({ id: `word-${position}`, pair: position, kind: "word", entry })
  })
  return shuffle(cards)
}

/** Permainan mencocokkan: pasangkan gambar dengan tulisannya. */
export default function MatchGame({ settings = {}, profileId, onExit, onFinish, onMistake }) {
  const lang = settings.lang || "id"
  const sound = settings.sound !== false
  const slow = settings.slow === true
  const pairCount = PAIR_COUNT[settings.length] || PAIR_COUNT.normal

  const [seed, setSeed] = useState(0)
  const [flipped, setFlipped] = useState([])
  const [matched, setMatched] = useState([])
  const [tries, setTries] = useState(0)
  const [done, setDone] = useState(false)
  const finishedRef = useRef(false)
  const timerRef = useRef(null)
  const scalesRef = useRef({})
  const shake = useRef(new Animated.Value(0)).current

  /** Nilai skala per pasangan, supaya kartu yang cocok bisa memantul sendiri. */
  const scaleFor = pair => {
    if (!scalesRef.current[pair]) scalesRef.current[pair] = new Animated.Value(1)
    return scalesRef.current[pair]
  }

  const popPair = pair => {
    const value = scaleFor(pair)
    value.setValue(1.14)
    Animated.spring(value, {
      toValue: 1,
      friction: 4,
      tension: 150,
      useNativeDriver: true
    }).start()
  }

  const wobble = () => {
    shake.setValue(0)
    Animated.sequence([
      Animated.timing(shake, { toValue: 7, duration: 60, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -7, duration: 60, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 0, duration: 60, useNativeDriver: true })
    ]).start()
  }

  const deck = useMemo(() => buildDeck(pairCount, lang), [pairCount, lang, seed])

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  useEffect(() => {
    stopSpeaking()
    return () => {
      clearTimer()
      stopSpeaking()
      stopVoiceAudio()
    }
  }, [clearTimer])

  useEffect(() => {
    if (!done || finishedRef.current) return
    finishedRef.current = true
    if (sound) playSfx("win")
    onFinish({ gameId: "match", score: matched.length, total: pairCount })
  }, [done, matched.length, pairCount, onFinish, sound])

  const restart = useCallback(() => {
    clearTimer()
    stopSpeaking()
    finishedRef.current = false
    setSeed(value => value + 1)
    setFlipped([])
    setMatched([])
    setTries(0)
    setDone(false)
  }, [clearTimer])

  const tapCard = card => {
    if (done) return
    if (matched.includes(card.pair)) return
    if (flipped.some(entry => entry.id === card.id)) return
    if (flipped.length >= 2) return

    const next = [...flipped, card]
    setFlipped(next)
    if (next.length < 2) return

    const [first, second] = next
    setTries(value => value + 1)

    if (first.pair === second.pair) {
      const nextMatched = [...matched, first.pair]
      setMatched(nextMatched)
      setFlipped([])
      popPair(first.pair)
      if (sound) {
        playSfx("match")
        playWordAudio(first.entry, lang, profileId, { slow })
      }
      if (nextMatched.length === pairCount) {
        timerRef.current = setTimeout(() => setDone(true), 600)
      }
      return
    }

    onMistake?.(first.entry.topicId, first.entry.key)
    wobble()
    timerRef.current = setTimeout(() => setFlipped([]), 900)
  }

  if (done) {
    return (
      <View style={styles.wrap}>
        <Card style={styles.resultCard}>
          <Text style={styles.resultEmoji}>🧩</Text>
          <Text style={text.h2}>Semua kartu cocok!</Text>
          <Text style={[text.muted, styles.center]}>
            {pairCount} pasangan selesai dalam {tries} percobaan.
          </Text>
          <Text style={styles.stars}>{"⭐".repeat(Math.max(1, Math.min(5, pairCount)))}</Text>
          <Button label="Main lagi 🔄" onPress={restart} />
          <Button label="Pilih permainan lain" variant="ghost" onPress={onExit} />
        </Card>
      </View>
    )
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.wrapContent}>
      <View style={styles.head}>
        <Pressable onPress={onExit} accessibilityRole="button" accessibilityLabel="Kembali">
          <Text style={styles.back}>← Kembali</Text>
        </Pressable>
        <Text style={styles.title}>🧩 Cocokkan Kartu</Text>
        <Text style={styles.counter}>
          {matched.length}/{pairCount}
        </Text>
      </View>

      <BrandMark />

      <ProgressBar percent={(matched.length / pairCount) * 100} color={colors.green} />

      <Text style={[text.muted, styles.center]}>
        Ketuk satu gambar dan satu tulisan. Kalau cocok, kartunya terbuka.
      </Text>

      <Animated.View style={[styles.grid, { transform: [{ translateX: shake }] }]}>
        {deck.map(card => {
          const isMatched = matched.includes(card.pair)
          const isOpen = isMatched || flipped.some(entry => entry.id === card.id)
          const label =
            card.kind === "word" ? card.entry[lang] || card.entry.en : "Tutup"
          return (
            <Animated.View
              key={card.id}
              style={[styles.cardWrap, { transform: [{ scale: scaleFor(card.pair) }] }]}
            >
            <Pressable
              onPress={() => tapCard(card)}
              disabled={isOpen}
              accessibilityRole="button"
              accessibilityLabel={
                card.kind === "word"
                  ? isOpen
                    ? `Tulisan ${label}`
                    : "Kartu tulisan"
                  : isOpen
                    ? `Gambar ${card.entry[lang] || card.entry.en}`
                    : "Kartu gambar"
              }
              accessibilityState={{ selected: isOpen, disabled: isMatched }}
              style={({ pressed }) => [
                styles.card,
                isOpen && styles.cardOpen,
                isMatched && styles.cardMatched,
                pressed && { opacity: 0.85 }
              ]}
            >
              {isOpen ? (
                card.kind === "emoji" ? (
                  <Text style={styles.cardEmoji}>{card.entry.emoji}</Text>
                ) : (
                  <Text style={styles.cardWord}>{label}</Text>
                )
              ) : (
                <Text style={styles.cardBack}>?</Text>
              )}
            </Pressable>
            </Animated.View>
          )
        })}
      </Animated.View>

      <View style={styles.feedback}>
        <Text style={styles.feedbackText}>
          {tries === 0 ? "Ayo mulai mencocokkan!" : `${tries} percobaan · ${matched.length} pasangan`}
        </Text>
        <Text style={styles.score}>⭐ {matched.length}</Text>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  wrap: { flex: 1, padding: 16, gap: 12, backgroundColor: colors.bg },
  scroll: { flex: 1, backgroundColor: colors.bg },
  wrapContent: { flexGrow: 1, padding: 16, gap: 12, backgroundColor: colors.bg },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  back: { fontSize: 14, fontWeight: "800", color: colors.blue },
  title: { flex: 1, fontSize: 16, fontWeight: "800", color: colors.ink, textAlign: "center" },
  counter: { fontSize: 12, fontWeight: "800", color: colors.muted },
  center: { textAlign: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  cardWrap: { flexBasis: "47%", flexGrow: 1 },
  card: {
    flex: 1,
    minHeight: 92,
    alignItems: "center",
    justifyContent: "center",
    padding: 8,
    borderRadius: radius.lg,
    borderWidth: 3,
    borderColor: "#fff",
    backgroundColor: colors.purple,
    shadowColor: "#2b1c46",
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3
  },
  cardOpen: { backgroundColor: "#fff", borderColor: "#e7dcff" },
  cardMatched: { backgroundColor: colors.softGreen, borderColor: "#8fe6bb", opacity: 0.85 },
  cardBack: { fontSize: 30, fontWeight: "800", color: "#fff" },
  cardEmoji: { fontSize: 40 },
  cardWord: { fontSize: 15, fontWeight: "800", color: colors.ink, textAlign: "center" },
  feedback: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: "#fff"
  },
  feedbackText: { flex: 1, fontSize: 12.5, fontWeight: "800", color: colors.muted },
  score: { fontSize: 12, fontWeight: "800", color: colors.ink },
  resultCard: { gap: 10, alignItems: "center", marginTop: 30 },
  resultEmoji: { fontSize: 64 },
  stars: { fontSize: 22 }
})
