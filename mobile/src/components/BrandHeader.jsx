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
  name: { ...text.h3, fontSize: 17, color: colors.ink },
  tagline: {
    fontSize: 10,
    fontWeight: "800",
    color: colors.muted,
    letterSpacing: 0.5,
    textTransform: "uppercase"
  }
})
