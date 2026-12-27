import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { FlatList, Platform, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Btn, Notice, Photo } from "@/components/aurevo/ui";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { useToast } from "@/components/ui/Toast";
import { useBag, type ResolvedLine } from "@/lib/bag";
import { tick } from "@/lib/haptics";
import { formatRs } from "@/lib/pricing";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

function Row({ label, value, strong = false, gold = false }: { label: string; value: string; strong?: boolean; gold?: boolean }) {
  return (
    <View className="flex-row items-baseline justify-between">
      <Text className={strong ? "font-heading text-[17px] text-foreground" : "font-body text-[15px] text-muted-foreground"}>{label}</Text>
      <Text
        className={strong ? "font-display text-[22px] text-foreground" : gold ? "font-body-bold text-[15px] text-gold" : "font-body text-[15px] text-foreground"}
        style={{ fontVariant: ["tabular-nums"] }}
      >
        {value}
      </Text>
    </View>
  );
}

export default function BagScreen() {
  const { lines, totals, count, setQuantity, restore } = useBag();
  const { show } = useToast();
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();

  const change = (line: ResolvedLine, quantity: number) => {
    tick();
    setQuantity(line.productId, line.size, quantity);
    if (quantity <= 0) {
      const { key: _key, available: _available, max: _max, ...saved } = line;
      show({ message: `${line.name} removed`, action: { label: "Undo", onPress: () => restore(saved) } });
    }
  };

  return (
    <FlatList
      data={lines}
      keyExtractor={(line) => line.key}
      className="bg-background"
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: (Platform.OS === "ios" ? 0 : insets.bottom) + clearance + 32, flexGrow: 1 }}
      ListHeaderComponent={
        <View className="pb-item">
          <Text accessibilityRole="header" className="font-display text-[34px] leading-[40px] text-foreground">
            Bag{count > 0 ? ` (${count})` : ""}
          </Text>
          {lines.length > 0 ? (
            <View className="mt-item rounded-control bg-card p-item" accessibilityLiveRegion="polite">
              <Text className="font-body-medium text-[15px] leading-[20px] text-foreground">
                {totals.piecesToBundle === 0
                  ? `Bundle unlocked: you save ${formatRs(totals.discount)}.`
                  : `Add ${totals.piecesToBundle} more ${totals.piecesToBundle === 1 ? "piece" : "pieces"} to save 10%.`}
              </Text>
            </View>
          ) : null}
        </View>
      }
      ItemSeparatorComponent={() => <View className="h-hairline bg-border" />}
      ListEmptyComponent={
        <Notice
          title="Your bag is empty."
          body="Pieces you add show up here. Pick 3 or more and save 10%."
          action={<Btn onPress={() => router.navigate("/")}>Shop the latest</Btn>}
        />
      }
      renderItem={({ item }) => (
        <View className="flex-row gap-item py-item">
          <Photo path={item.image} label={item.name} className="h-[100px] w-[80px] rounded-control" />
          <View className="flex-1 justify-between">
            <View>
              <Text numberOfLines={2} className="font-body-medium text-[15px] leading-[20px] text-foreground">
                {item.name}
              </Text>
              <Text className="font-body text-[13px] text-muted-foreground">
                Size {item.size} · {formatRs(item.price)}
              </Text>
              {!item.available ? <Text className="font-body-medium text-[13px] text-destructive">No longer available</Text> : null}
            </View>
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center rounded-control border border-border">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={item.quantity === 1 ? `Remove ${item.name}` : `One fewer ${item.name}`}
                  onPress={() => change(item, item.quantity - 1)}
                  className="h-[44px] w-[44px] items-center justify-center active:bg-secondary"
                >
                  <SymbolView {...symbolProps(item.quantity === 1 ? "trash" : "minus")} size={18} tintColor={c.foreground} />
                </Pressable>
                <Text className="min-w-[28px] text-center font-body-bold text-[15px] text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                  {item.quantity}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`One more ${item.name}`}
                  accessibilityState={{ disabled: item.quantity >= item.max }}
                  disabled={item.quantity >= item.max}
                  onPress={() => change(item, item.quantity + 1)}
                  className="h-[44px] w-[44px] items-center justify-center active:bg-secondary disabled:opacity-30"
                >
                  <SymbolView {...symbolProps("plus")} size={18} tintColor={c.foreground} />
                </Pressable>
              </View>
              <Text className="font-body-bold text-[15px] text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                {formatRs(item.price * item.quantity)}
              </Text>
            </View>
          </View>
        </View>
      )}
      ListFooterComponent={
        lines.length > 0 ? (
          <View className="mt-item gap-stack border-t-hairline border-border pt-inset">
            <Row label="Subtotal" value={formatRs(totals.subtotal)} />
            {totals.discount > 0 ? <Row label="Bundle discount (10%)" value={`−${formatRs(totals.discount)}`} gold /> : null}
            <Row label="Delivery" value={totals.delivery === 0 ? "Free" : formatRs(totals.delivery)} />
            <View className="mt-stack">
              <Row label="Total" value={formatRs(totals.total)} strong />
            </View>
            <Btn className="mt-item" disabled={count === 0} onPress={() => router.push("/checkout")}>
              Check out
            </Btn>
            <Text className="text-center font-body text-[13px] text-muted-foreground">Cash on Delivery</Text>
          </View>
        ) : undefined
      }
    />
  );
}
