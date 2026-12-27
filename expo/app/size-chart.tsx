import { ScrollView, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SizeChart, Skeleton } from "@/components/aurevo/ui";
import { readable } from "@/lib/layout";
import { useStore } from "@/lib/store";

export default function SizeChartScreen() {
  const { data } = useStore();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView className="bg-background" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ ...readable, padding: 20, paddingBottom: insets.bottom + 32, gap: 12 }}>
      <Text className="font-body text-[15px] leading-[22px] text-muted-foreground">
        Measured flat, in inches. Compare with a piece you already own and like.
      </Text>
      {data ? <SizeChart rows={data.settings.sizeChart} /> : <Skeleton className="h-[200px]" />}
    </ScrollView>
  );
}
