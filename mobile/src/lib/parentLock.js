import AsyncStorage from "@react-native-async-storage/async-storage"

const KEY = "pembelajar-mobile-parent-v1"

/** Muat PIN tersimpan (string 4 digit) atau null. */
export async function loadParentPin() {
  try {
    const raw = await AsyncStorage.getItem(KEY)
    if (!raw) return null
    const value = JSON.parse(raw)
    const pin = value && value.pin
    return typeof pin === "string" && /^\d{4}$/.test(pin) ? pin : null
  } catch {
    return null
  }
}

export async function saveParentPin(pin) {
  if (typeof pin !== "string" || !/^\d{4}$/.test(pin)) throw new Error("PIN harus 4 angka")
  await AsyncStorage.setItem(KEY, JSON.stringify({ pin }))
}

export async function clearParentPin() {
  await AsyncStorage.removeItem(KEY)
}
