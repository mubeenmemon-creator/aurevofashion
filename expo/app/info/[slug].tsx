import { Stack, useLocalSearchParams } from "expo-router";
import { ScrollView, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { infoPages } from "@/lib/info";
import { readable } from "@/lib/layout";

export default function InfoScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const insets = useSafeAreaInsets();
  const page = infoPages[slug ?? ""] ?? { title: "Aurevo", body: ["This page isn’t available."] };
  return (
    <ScrollView className="bg-background" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ ...readable, padding: 20, paddingBottom: insets.bottom + 32, gap: 16 }}>
      <Stack.Screen options={{ title: page.title }} />
      {page.body.map((paragraph) => (
        <Text key={paragraph} className="font-body text-[17px] leading-[26px] text-foreground">
          {paragraph}
        </Text>
      ))}
    </ScrollView>
  );
}
