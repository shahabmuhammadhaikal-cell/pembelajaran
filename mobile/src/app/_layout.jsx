import { View } from "react-native"
import { Stack } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { SafeAreaProvider } from "react-native-safe-area-context"
import { KidsProvider } from "../lib/progress"
import { AccountProvider } from "../lib/account"
import TimeGuard from "../components/TimeGuard"

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <KidsProvider>
        <AccountProvider>
          <View style={{ flex: 1 }}>
            <StatusBar style="dark" />
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#f4f8ff" } }} />
            <TimeGuard />
          </View>
        </AccountProvider>
      </KidsProvider>
    </SafeAreaProvider>
  )
}
