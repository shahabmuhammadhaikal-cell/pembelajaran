import { useEffect, useState } from "react"
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native"
import { useRouter } from "expo-router"
import { Button, Card, Screen, SectionTitle } from "../components/ui"
import { useKids } from "../lib/progress"
import { colors, radius, text } from "../lib/theme"
import { loadParentPin, saveParentPin, clearParentPin } from "../lib/parentLock"
import PinModal from "../components/PinModal"

const AVATARS = ["🐣", "🦉", "🐧", "🦄", "🐬", "🦖", "🐼", "🐯", "🚀", "🌸", "⚽", "🧸"]

export default function ProfileScreen() {
  const router = useRouter()
  const {
    profiles,
    activeId,
    maxProfiles,
    switchProfile,
    addProfile,
    renameProfile,
    setAvatar,
    deleteProfile
  } = useKids()

  const [pin, setPin] = useState(null)
  const [pinChecked, setPinChecked] = useState(false)
  const [pendingAction, setPendingAction] = useState(null) // { run }

  const [addOpen, setAddOpen] = useState(false)
  const [addName, setAddName] = useState("")
  const [addAvatar, setAddAvatar] = useState("🐣")

  const [editTarget, setEditTarget] = useState(null) // profile id
  const [editName, setEditName] = useState("")
  const [editAvatar, setEditAvatar] = useState("🐣")

  const [pinModalOpen, setPinModalOpen] = useState(false)
  const [pinTitle, setPinTitle] = useState("PIN orang tua")
  const [pinSubtitle, setPinSubtitle] = useState("")

  const [pinSetupOpen, setPinSetupOpen] = useState(false)
  const [pinSetupValue, setPinSetupValue] = useState("")
  const [pinSetupError, setPinSetupError] = useState("")

  useEffect(() => {
    let cancelled = false
    loadParentPin().then(value => {
      if (!cancelled) {
        setPin(value)
        setPinChecked(true)
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  const requirePin = action => {
    if (!pin) {
      action()
      return
    }
    setPendingAction(() => action)
    setPinTitle("PIN orang tua")
    setPinSubtitle("Masukkan PIN untuk melanjutkan.")
    setPinModalOpen(true)
  }

  const handlePinSubmit = async entered => {
    if (entered !== pin) return false
    setPinModalOpen(false)
    const action = pendingAction
    setPendingAction(null)
    if (action) action()
    return true
  }

  const handleAdd = () => {
    if (profiles.length >= maxProfiles) {
      Alert.alert("Maksimal profil", `Bisa membuat sampai ${maxProfiles} profil anak.`)
      return
    }
    setAddName(`Anak ${profiles.length + 1}`)
    setAddAvatar("🐣")
    setAddOpen(true)
  }

  const confirmAdd = () => {
    const id = addProfile({ name: addName, avatar: addAvatar })
    if (!id) return
    switchProfile(id)
    setAddOpen(false)
  }

  const openEdit = profile => {
    setEditTarget(profile.id)
    setEditName(profile.name)
    setEditAvatar(profile.avatar)
  }

  const confirmEdit = () => {
    if (!editTarget) return
    renameProfile(editTarget, editName)
    setAvatar(editTarget, editAvatar)
    setEditTarget(null)
  }

  const handleDelete = id => {
    requirePin(() => {
      Alert.alert("Hapus profil", "Progres anak ini akan hilang. Lanjut?", [
        { text: "Batal", style: "cancel" },
        {
          text: "Hapus",
          style: "destructive",
          onPress: () => deleteProfile(id)
        }
      ])
    })
  }

  const handlePinSetup = async () => {
    const value = pinSetupValue.trim()
    if (!/^\d{4}$/.test(value)) {
      setPinSetupError("PIN harus 4 angka.")
      return
    }
    await saveParentPin(value)
    setPin(value)
    setPinSetupValue("")
    setPinSetupError("")
    setPinSetupOpen(false)
  }

  const handlePinRemove = async () => {
    requirePin(async () => {
      await clearParentPin()
      setPin(null)
    })
  }

  if (!pinChecked) {
    return (
      <Screen>
        <Text style={text.muted}>Memuat profil…</Text>
      </Screen>
    )
  }

  return (
    <Screen>
      <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Kembali" style={styles.back}>
        <Text style={styles.backText}>← Kembali</Text>
      </Pressable>

      <SectionTitle emoji="👨‍👩‍👧" title="Profil anak" subtitle="Satu perangkat bisa dipakai beberapa anak." />

      <View style={styles.list}>
        {profiles.map(profile => (
          <Card
            key={profile.id}
            style={[styles.profileCard, profile.id === activeId && styles.profileActive]}
          >
            <Pressable
              onPress={() => switchProfile(profile.id)}
              accessibilityRole="button"
              accessibilityLabel={`Pilih ${profile.name}`}
              style={styles.profileMain}
            >
              <Text style={styles.avatar}>{profile.avatar}</Text>
              <View style={styles.profileInfo}>
                <Text style={styles.profileName}>{profile.name}</Text>
                <Text style={text.muted}>⭐ {profile.stars} bintang · 📚 {profile.learned} kata</Text>
              </View>
              {profile.id === activeId ? <Text style={styles.activeMark}>✓</Text> : null}
            </Pressable>
            <View style={styles.profileActions}>
              <Pressable
                onPress={() => openEdit(profile)}
                accessibilityRole="button"
                accessibilityLabel={`Ubah ${profile.name}`}
                style={styles.iconBtn}
              >
                <Text style={styles.iconText}>✏️</Text>
              </Pressable>
              {profiles.length > 1 ? (
                <Pressable
                  onPress={() => handleDelete(profile.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`Hapus ${profile.name}`}
                  style={styles.iconBtn}
                >
                  <Text style={styles.iconText}>🗑️</Text>
                </Pressable>
              ) : null}
            </View>
          </Card>
        ))}
      </View>

      <Button
        label={profiles.length >= maxProfiles ? `Maksimal ${maxProfiles} profil` : "➕ Tambah profil anak"}
        variant="ghost"
        onPress={handleAdd}
        disabled={profiles.length >= maxProfiles}
      />

      <SectionTitle emoji="🔒" title="Kunci orang tua" subtitle="Lindungi pengaturan penting dengan PIN 4 angka." />
      <Card style={styles.stack}>
        <Text style={text.label}>{pin ? "PIN sudah diatur" : "Belum ada PIN"}</Text>
        <Text style={text.muted}>
          {pin
            ? "PIN dipakai untuk menghapus profil dan mengatur PIN."
            : "Tanpa PIN, siapa pun bisa mengubah profil."}
        </Text>
        <View style={styles.row}>
          <Button
            label={pin ? "Ubah PIN" : "Atur PIN"}
            variant="ghost"
            size="sm"
            onPress={() => {
              setPinSetupValue("")
              setPinSetupError("")
              setPinSetupOpen(true)
            }}
            style={styles.grow}
          />
          {pin ? (
            <Button label="Hapus PIN" variant="ghost" size="sm" onPress={handlePinRemove} style={styles.grow} />
          ) : null}
        </View>
      </Card>

      {/* Panel orang tua: laporan waktu belajar dan batas harian. */}
      <SectionTitle emoji="📊" title="Panel orang tua" subtitle="Laporan dan batas waktu belajar." />
      <Card style={styles.stack}>
        <Text style={text.muted}>
          Lihat rekap waktu belajar 7 hari, akurasi ulangan, kata sulit, dan atur batas waktu tiap anak.
        </Text>
        <Button
          label="Buka panel orang tua →"
          onPress={() => requirePin(() => router.push("/orangtua"))}
        />
      </Card>

      {/* Modal tambah profil */}
      <Modal visible={addOpen} transparent animationType="fade" onRequestClose={() => setAddOpen(false)}>
        <View style={styles.backdrop}>
          <Card style={styles.card}>
            <Text style={text.h3}>Profil baru</Text>
            <Text style={text.label}>Nama</Text>
            <TextInput
              value={addName}
              onChangeText={setAddName}
              placeholder="Nama anak"
              placeholderTextColor="#a79bbb"
              style={styles.input}
              maxLength={20}
            />
            <Text style={text.label}>Avatar</Text>
            <View style={styles.avatarGrid}>
              {AVATARS.map(item => (
                <Pressable
                  key={item}
                  onPress={() => setAddAvatar(item)}
                  style={[styles.avatarChoice, item === addAvatar && styles.avatarChoiceActive]}
                >
                  <Text style={styles.avatarChoiceText}>{item}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.row}>
              <Button label="Batal" variant="ghost" onPress={() => setAddOpen(false)} style={styles.grow} />
              <Button label="Simpan" onPress={confirmAdd} style={styles.grow} />
            </View>
          </Card>
        </View>
      </Modal>

      {/* Modal ubah profil */}
      <Modal visible={Boolean(editTarget)} transparent animationType="fade" onRequestClose={() => setEditTarget(null)}>
        <View style={styles.backdrop}>
          <Card style={styles.card}>
            <Text style={text.h3}>Ubah profil</Text>
            <Text style={text.label}>Nama</Text>
            <TextInput
              value={editName}
              onChangeText={setEditName}
              placeholder="Nama anak"
              placeholderTextColor="#a79bbb"
              style={styles.input}
              maxLength={20}
            />
            <Text style={text.label}>Avatar</Text>
            <View style={styles.avatarGrid}>
              {AVATARS.map(item => (
                <Pressable
                  key={item}
                  onPress={() => setEditAvatar(item)}
                  style={[styles.avatarChoice, item === editAvatar && styles.avatarChoiceActive]}
                >
                  <Text style={styles.avatarChoiceText}>{item}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.row}>
              <Button label="Batal" variant="ghost" onPress={() => setEditTarget(null)} style={styles.grow} />
              <Button label="Simpan" onPress={confirmEdit} style={styles.grow} />
            </View>
          </Card>
        </View>
      </Modal>

      {/* Modal atur PIN */}
      <Modal visible={pinSetupOpen} transparent animationType="fade" onRequestClose={() => setPinSetupOpen(false)}>
        <View style={styles.backdrop}>
          <Card style={styles.card}>
            <Text style={text.h3}>{pin ? "Ubah PIN" : "Atur PIN"}</Text>
            <Text style={text.muted}>Masukkan 4 angka baru.</Text>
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
            {pinSetupError ? <Text style={styles.error}>{pinSetupError}</Text> : null}
            <View style={styles.row}>
              <Button label="Batal" variant="ghost" onPress={() => setPinSetupOpen(false)} style={styles.grow} />
              <Button label="Simpan" onPress={handlePinSetup} style={styles.grow} />
            </View>
          </Card>
        </View>
      </Modal>

      <PinModal
        visible={pinModalOpen}
        title={pinTitle}
        subtitle={pinSubtitle}
        onCancel={() => {
          setPinModalOpen(false)
          setPendingAction(null)
        }}
        onSubmit={handlePinSubmit}
      />
    </Screen>
  )
}

const styles = StyleSheet.create({
  back: { alignSelf: "flex-start", paddingVertical: 6 },
  backText: { fontSize: 13, fontWeight: "800", color: colors.blue },
  list: { gap: 10 },
  profileCard: { gap: 8 },
  profileActive: { borderColor: colors.blue, borderWidth: 2 },
  profileMain: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { fontSize: 28 },
  profileInfo: { flex: 1, gap: 2 },
  profileName: { ...text.h3, fontSize: 15 },
  activeMark: { fontSize: 18, fontWeight: "900", color: colors.blue },
  profileActions: { flexDirection: "row", gap: 6, justifyContent: "flex-end" },
  iconBtn: { paddingHorizontal: 8, paddingVertical: 4 },
  iconText: { fontSize: 18 },
  stack: { gap: 8 },
  row: { flexDirection: "row", gap: 8 },
  grow: { flex: 1 },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(20, 20, 40, 0.45)",
    justifyContent: "center",
    padding: 20
  },
  card: { gap: 10 },
  input: {
    minHeight: 46,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: "#fff",
    paddingHorizontal: 14,
    fontSize: 14,
    color: colors.ink
  },
  avatarGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  avatarChoice: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff"
  },
  avatarChoiceActive: { borderColor: colors.blue, backgroundColor: colors.softBlue },
  avatarChoiceText: { fontSize: 20 },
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
