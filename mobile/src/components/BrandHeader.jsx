import { Image, StyleSheet, Text, View } from "react-native"
import { colors, radius, text } from "../lib/theme"

/** Logo + nama aplikasi agar jelas aplikasi ini milik siapa. */
export default function BrandHeader({ right }) {
  return (
    <View style={styles.row}>
      <View style={styles.brand}>
        <Image
          source={require("../../assets/icon.png")}
          style={styles.logo}
          accessibilityLabel="Logo Belajar Bersama Haikal"
        />
        <View style={styles.copy}>
          <Text style={styles.name} numberOfLines={1}>
            Belajar Bersama Haikal
          </Text>
          <Text style={styles.tagline}>Belajar sambil bermain</Text>
        </View>
      </View>
      {right}
    </View>
  )
}

/** Versi ringkas branding: logo kecil + nama, untuk layar dalam (belajar, cerita, permainan). */
export function BrandMark({ style }) {
  return (
    <View style={[styles.mark, style]}>
      <Image
        source={require("../../assets/icon.png")}
        style={styles.markLogo}
        accessibilityLabel="Logo Belajar Bersama Haikal"
      />
      <Text style={styles.markText} numberOfLines={1}>
        Belajar Bersama Haikal
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  brand: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  logo: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: "#fff",
    backgroundColor: "#F6F3E2"
  },
  copy: { flex: 1, gap: 1 },
  mark: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    backgroundColor: "#fffaf0",
    borderWidth: 1,
    borderColor: "#efe4cf",
    alignSelf: "center"
  },
  markLogo: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: "#F6F3E2"
  },
  markText: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.ink,
    letterSpacing: 0.3
  },
  name: { ...text.h3, fontSize: 17, color: colors.ink },
  tagline: {
    fontSize: 10,
    fontWeight: "800",
    color: colors.muted,
    letterSpacing: 0.5,
    textTransform: "uppercase"
  }
})
