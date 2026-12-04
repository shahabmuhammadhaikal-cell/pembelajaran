import { useRef, useState } from "react"
import {
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View
} from "react-native"
import { useRouter } from "expo-router"
import Svg, { Circle, G, Line, Path, Text as SvgText } from "react-native-svg"
import { Button, Card, ProgressBar, Screen, SectionTitle } from "../components/ui"
import { BrandMark } from "../components/BrandHeader"
import { useKids } from "../lib/progress"
import { HIJAIYAH_LETTERS } from "../lib/hijaiyah"
import { PASS_SCORE, scoreStrokes, starsForWriting } from "../lib/writing"
import { guideFor } from "../lib/hijaiyahPaths"
import { speak } from "../lib/speech"
import { colors, radius, text } from "../lib/theme"

function pathFor(points) {
  if (!points || !points.length) return ""
  return points
    .map((point, index) => `${index ? "L" : "M"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(" ")
}

export default function WritingScreen() {
  const router = useRouter()
  const { width } = useWindowDimensions()
  const { kids, actions } = useKids()
  const size = Math.max(200, Math.min(width - 80, 320))

  const [index, setIndex] = useState(0)
  const [strokes, setStrokes] = useState([])
  const [result, setResult] = useState(null)

  const letter = HIJAIYAH_LETTERS[index]
  const guide = guideFor(letter.id)
  const guidePaths = ((guide && guide.strokes) || []).map(stroke =>
    stroke.map(([x, y]) => ({ x: x * size, y: y * size }))
  )
  const guideDots = ((guide && guide.dots) || []).map(([x, y]) => ({ x: x * size, y: y * size }))
  const written = Object.keys(kids.writing || {}).length
  const record = kids.writing ? kids.writing[letter.id] : null

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: event => {
        const { locationX, locationY } = event.nativeEvent
        setStrokes(previous => [...previous, [{ x: locationX, y: locationY }]])
        setResult(null)
      },
      onPanResponderMove: event => {
        const { locationX, locationY } = event.nativeEvent
        setStrokes(previous => {
          if (!previous.length) return previous
          const current = previous[previous.length - 1]
          const last = current[current.length - 1]
          if (Math.hypot(locationX - last.x, locationY - last.y) < 3) return previous
          const next = previous.slice(0, -1)
          next.push([...current, { x: locationX, y: locationY }])
          return next
        })
      }
    })
  ).current

  const goTo = next => {
    setIndex((next + HIJAIYAH_LETTERS.length) % HIJAIYAH_LETTERS.length)
    setStrokes([])
    setResult(null)
  }

  const clear = () => {
    setStrokes([])
    setResult(null)
  }

  const check = () => {
    const { score, precision, coverage, start, order } = scoreStrokes(strokes, size, guide)
    const stars = starsForWriting(score, start, order)
    const previous = record
    if (score > 0) actions.saveWriting(letter.id, score)
    const earned = !previous && stars > 0 ? stars : 0
    if (earned) actions.addStars(earned)
    setResult({
      score,
      precision,
      coverage,
      start,
      order,
      stars,
      earned,
      best: Math.max(score, previous ? previous.score : 0),
      first: !previous
    })
  }

  return (
    <Screen>
      <View style={styles.head}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Kembali">
          <Text style={styles.back}>← Kembali</Text>
        </Pressable>
        <Text style={styles.headTitle}>✍️ Menulis huruf</Text>
        <Text style={styles.counter}>
          {index + 1}/{HIJAIYAH_LETTERS.length}
        </Text>
      </View>

      <BrandMark />

      <Card style={styles.letterCard}>
        <View style={styles.letterTop}>
          <View style={styles.flex}>
            <Text style={text.h2}>
              {letter.letter} · {letter.name}
            </Text>
            <Text style={text.muted}>
              Mulai dari titik hijau, lalu telusuri garis putus-putus dengan jari.
            </Text>
          </View>
          <Button
            label="🔊"
            size="sm"
            variant="ghost"
            onPress={() => speak(letter.letter, "ar", { latin: letter.name })}
          />
        </View>

        <View
          style={[styles.canvas, { width: size, height: size }]}
          {...panResponder.panHandlers}
          accessibilityLabel={`Kanvas menulis huruf ${letter.name}`}
        >
          <Svg width={size} height={size} pointerEvents="none" style={StyleSheet.absoluteFill}>
            {[0.28, 0.5, 0.72].map(ratio => (
              <Line
                key={ratio}
                x1={0}
                y1={size * ratio}
                x2={size}
                y2={size * ratio}
                stroke="#e6dcf7"
                strokeWidth={1.5}
                strokeDasharray="6 8"
              />
            ))}
            {guidePaths.map((stroke, strokeIndex) => (
              <Path
                key={`guide-${strokeIndex}`}
                d={pathFor(stroke)}
                stroke="#cdbbea"
                strokeWidth={Math.max(10, size * 0.075)}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
                strokeDasharray={`${Math.max(1, size * 0.004)} ${Math.max(7, size * 0.03)}`}
              />
            ))}
            {guideDots.map((dot, dotIndex) => (
              <Circle
                key={`dot-${dotIndex}`}
                cx={dot.x}
                cy={dot.y}
                r={Math.max(3, size * 0.016)}
                fill="#c9b8e8"
              />
            ))}
            {strokes.map((stroke, strokeIndex) => (
              <Path
                key={strokeIndex}
                d={pathFor(stroke)}
                stroke={colors.purple}
                strokeWidth={Math.max(8, size * 0.035)}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            ))}
            {guidePaths.map((stroke, strokeIndex) => (
              <G key={`start-${strokeIndex}`}>
                <Circle
                  cx={stroke[0].x}
                  cy={stroke[0].y}
                  r={Math.max(7, size * 0.026)}
                  fill="#1aa06a"
                />
                <SvgText
                  x={stroke[0].x}
                  y={stroke[0].y + size * 0.012}
                  fontSize={Math.max(9, size * 0.03)}
                  fontWeight="bold"
                  fill="#ffffff"
                  textAnchor="middle"
                >
                  {strokeIndex + 1}
                </SvgText>
              </G>
            ))}
          </Svg>
        </View>

        <View style={styles.tools}>
          <Button label="🧽 Hapus" variant="ghost" size="sm" onPress={clear} style={styles.grow} />
          <Button
            label="✅ Nilai tulisan"
            size="sm"
            onPress={check}
            disabled={!strokes.length}
            style={styles.grow}
          />
        </View>

        <Text style={styles.record}>
          {record
            ? `Rekor huruf ini: ${record.score}`
            : "Belum pernah dinilai. Selesaikan satu huruf untuk mendapat bintang."}
        </Text>
      </Card>

      {result ? (
        <Card style={[styles.resultCard, { borderColor: result.stars ? "#ffe1a1" : colors.line }]}>
          <Text style={styles.resultEmoji}>
            {result.stars === 3 ? "🏆" : result.stars === 2 ? "🌟" : result.stars === 1 ? "👍" : "🙂"}
          </Text>
          <Text style={text.h2}>
            {result.score >= PASS_SCORE ? "Bagus, terus berlatih!" : "Belum penuh, coba lagi ya"}
          </Text>
          <Text style={[text.muted, styles.center]}>
            Nilai {result.score} · rekor {result.best}
            {result.earned ? ` · dapat ${result.earned} ⭐` : ""}
          </Text>
          <Text style={[text.muted, styles.center]}>
            Mengikuti jalur {Math.round(result.precision * 100)}% · jalur tertelusuri{" "}
            {Math.round(result.coverage * 100)}%
          </Text>
          <Text style={[text.muted, styles.center]}>
            Mulai dari titik awal {Math.round(result.start * 100)}% · urutan goresan{" "}
            {Math.round(result.order * 100)}%
          </Text>
          {result.stars === 0 && (result.start < 0.7 || result.order < 0.75) ? (
            <Text style={[text.muted, styles.center]}>
              Mulai goresan pertama tepat di titik hijau, lalu ikuti garis putus-putus sampai
              ujung sesuai nomor urut goresan.
            </Text>
          ) : null}
          {result.stars ? (
            <Text style={styles.stars}>{"⭐".repeat(result.stars)}</Text>
          ) : (
            <Text style={[text.muted, styles.center]}>
              Telusuri lagi dari titik hijau mengikuti garis putus-putus sampai seluruh huruf
              dan sesuai urutan goresan, lalu nilai lagi.
            </Text>
          )}
          <View style={styles.tools}>
            <Button label="🔁 Coba lagi" variant="ghost" size="sm" onPress={clear} style={styles.grow} />
            <Button
              label="Berikutnya →"
              size="sm"
              onPress={() => goTo(index + 1)}
              style={styles.grow}
            />
          </View>
        </Card>
      ) : null}

      <View style={styles.nav}>
        <Button label="← Sebelumnya" variant="ghost" size="sm" onPress={() => goTo(index - 1)} />
        <Button label="Berikutnya →" size="sm" onPress={() => goTo(index + 1)} />
      </View>

      <SectionTitle
        emoji="📚"
        title="Pilih huruf"
        subtitle={`${written}/${HIJAIYAH_LETTERS.length} huruf selesai`}
      />
      <ProgressBar percent={(written / HIJAIYAH_LETTERS.length) * 100} color={colors.green} height={8} />
      <View style={styles.grid}>
        {HIJAIYAH_LETTERS.map((item, itemIndex) => {
          const done = Boolean(kids.writing && kids.writing[item.id])
          return (
            <Pressable
              key={item.id}
              onPress={() => goTo(itemIndex)}
              accessibilityRole="button"
              accessibilityLabel={`Huruf ${item.name}${done ? ", sudah selesai" : ""}`}
              style={[
                styles.chip,
                itemIndex === index && styles.chipActive,
                done && styles.chipDone
              ]}
            >
              <Text style={styles.chipLetter}>{item.letter}</Text>
              <Text style={styles.chipName}>{item.name}</Text>
              {done ? <Text style={styles.chipTick}>✓</Text> : null}
            </Pressable>
          )
        })}
      </View>

      <Text style={[text.muted, styles.note]}>
        Nilai dihitung dari kedekatan goresan dengan jalur huruf (garis putus-putus), seberapa
        penuh jalur itu ditelusuri, apakah goresan dimulai di titik hijau, dan apakah urutan
        goresannya benar — bukan dari pengenalan bentuk tulisan. Bintang 2–3 hanya diberikan bila
        cara menulisnya benar. Bintang hanya diberikan sekali untuk tiap huruf.
      </Text>
    </Screen>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  back: { fontSize: 14, fontWeight: "800", color: colors.blue },
  headTitle: { flex: 1, textAlign: "center", fontSize: 16, fontWeight: "800", color: colors.ink },
  counter: { fontSize: 12, fontWeight: "800", color: colors.muted },
  letterCard: { gap: 10, alignItems: "center" },
  letterTop: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "stretch" },
  flex: { flex: 1, gap: 2 },
  canvas: {
    borderRadius: radius.lg,
    borderWidth: 3,
    borderColor: "#dcd2f0",
    backgroundColor: "#fff",
    overflow: "hidden"
  },
  tools: { flexDirection: "row", gap: 8, alignSelf: "stretch" },
  grow: { flex: 1 },
  record: { fontSize: 11.5, fontWeight: "700", color: colors.muted, textAlign: "center" },
  resultCard: { gap: 6, alignItems: "center", backgroundColor: "#fffaf0" },
  resultEmoji: { fontSize: 46 },
  stars: { fontSize: 24, letterSpacing: 2 },
  center: { textAlign: "center" },
  nav: { flexDirection: "row", justifyContent: "space-between", gap: 10 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    width: 62,
    alignItems: "center",
    gap: 1,
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: "#fff"
  },
  chipActive: { borderColor: colors.purple, backgroundColor: "#f6f0ff" },
  chipDone: { backgroundColor: "#f0fdf7", borderColor: "#bfeeda" },
  chipLetter: { fontSize: 24, fontWeight: "700", color: colors.ink, writingDirection: "rtl" },
  chipName: { fontSize: 9.5, fontWeight: "800", color: colors.muted },
  chipTick: { position: "absolute", top: 2, right: 4, fontSize: 10, fontWeight: "900", color: "#0f8a5f" },
  note: { textAlign: "center" }
})
