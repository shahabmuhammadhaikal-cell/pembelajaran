import { useEffect, useState } from "react"
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native"
import { Button, Card } from "./ui"
import { colors, radius, text } from "../lib/theme"

export default function PinModal({ visible, title, subtitle, onCancel, onSubmit }) {
  const [value, setValue] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (visible) {
      setValue("")
      setError("")
      setBusy(false)
    }
  }, [visible])

  const submit = async () => {
    if (value.trim().length !== 4) {
      setError("PIN harus 4 angka.")
      return
    }
    setBusy(true)
    setError("")
    try {
      const ok = await onSubmit(value.trim())
      if (!ok) setError("PIN salah. Coba lagi.")
    } catch {
      setError("Terjadi kesalahan. Coba lagi.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <Card style={styles.card}>
          <Text style={text.h3}>{title}</Text>
          {subtitle ? <Text style={text.muted}>{subtitle}</Text> : null}
          <TextInput
            value={value}
            onChangeText={t => setValue(t.replace(/[^0-9]/g, "").slice(0, 4))}
            placeholder="••••"
            placeholderTextColor="#a79bbb"
            accessibilityLabel="PIN orang tua"
            keyboardType="number-pad"
            secureTextEntry
            maxLength={4}
            style={styles.input}
            autoFocus
            onSubmitEditing={submit}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={styles.row}>
            <Button label="Batal" variant="ghost" onPress={onCancel} disabled={busy} style={styles.grow} />
            <Button label={busy ? "Memeriksa…" : "Lanjut"} onPress={submit} disabled={busy} style={styles.grow} />
          </View>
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
  error: {
    fontSize: 13,
    fontWeight: "700",
    color: "#b93b5b",
    backgroundColor: "#fff2f5",
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: "#ffc7d5",
    padding: 10
  }
})
