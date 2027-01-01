import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { FlatList, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Btn, Notice, Photo, Skeleton } from "@/components/aurevo/ui";
import { useToast } from "@/components/ui/Toast";
import { ZoomTarget } from "@/components/ui/ZoomLink";
import { useBag } from "@/lib/bag";
import { success, tick } from "@/lib/haptics";
import { READABLE_WIDTH } from "@/lib/layout";
import { formatRs } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = useStore();
  const { add } = useBag();
  const { show } = useToast();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const width = Math.min(window.width, READABLE_WIDTH);
  const [size, setSize] = useState<string | null>(null);
  const [needSize, setNeedSize] = useState(false);

  const product = data?.products.find((p) => p.id === id);

  if (!product) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <ZoomTarget />
        {loading && !data ? (
          <View className="gap-item p-margin">
            <Skeleton className="aspect-[4/5]" />
            <Skeleton className="h-[28px] w-2/3" />
            <Skeleton className="h-[20px] w-1/3" />
          </View>
        ) : error && !data ? (
          <Notice title="The shop didn’t load." body="Check your connection and try again." action={<Btn onPress={() => void reload()}>Try again</Btn>} />
        ) : (
          <Notice title="This piece is gone." body="It may have sold out or been taken down." action={<Btn onPress={() => router.navigate("/")}>Back to the shop</Btn>} />
        )}
      </View>
    );
  }

  const inStock = product.sizes.filter((s) => s.stock > 0);
  const soldOut = product.soldOut || inStock.length === 0;
  const photos = product.images.length > 0 ? product.images : [null];

  const addToBag = () => {
    if (!size) {
      setNeedSize(true);
      return;
    }
    add(product, size);
    success();
    show({ message: `${product.name} (${size}) added`, action: { label: "View bag", onPress: () => router.navigate("/bag") } });
  };

  return (
    <View className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <ZoomTarget style={{ width, alignSelf: "center" }}>
          <FlatList
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={photos.length > 1}
            data={photos}
            keyExtractor={(path, index) => path ?? String(index)}
            renderItem={({ item, index }) => (
              <Photo path={item} label={`${product.name}, photo ${index + 1} of ${photos.length}`} priority={index === 0} className="aspect-[4/5]" />
            )}
            getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
            CellRendererComponent={({ children, style }) => <View style={[style, { width }]}>{children}</View>}
          />
        </ZoomTarget>
        <View className="gap-item px-margin pt-inset" style={{ width: "100%", maxWidth: READABLE_WIDTH, alignSelf: "center" }}>
          <View className="gap-inline">
            <Text accessibilityRole="header" className="font-heading text-[28px] leading-[34px] text-foreground">
              {product.name}
            </Text>
            <View className="flex-row items-baseline gap-stack">
              <Text className="font-body-medium text-[17px] text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                {formatRs(product.price)}
              </Text>
              {product.compareAtPrice && product.compareAtPrice > product.price ? (
                <Text className="font-body text-[15px] text-muted-foreground" style={{ textDecorationLine: "line-through" }}>
                  {formatRs(product.compareAtPrice)}
                </Text>
              ) : null}
            </View>
          </View>

          <View className="gap-stack">
            <View className="flex-row items-center justify-between">
              <Text className="font-body-medium text-[15px] text-foreground">Size</Text>
              <Pressable accessibilityRole="button" onPress={() => router.push("/size-chart")} className="min-h-[44px] justify-center active:opacity-60">
                <Text className="font-body text-[15px] text-foreground" style={{ textDecorationLine: "underline" }}>
                  Size chart
                </Text>
              </Pressable>
            </View>
            <View className="flex-row flex-wrap gap-stack">
              {product.sizes.map((s) => {
                const on = size === s.size;
                const off = product.soldOut || s.stock <= 0;
                return (
                  <Pressable
                    key={s.size}
                    accessibilityRole="button"
                    accessibilityLabel={`Size ${s.size}${off ? ", sold out" : ""}`}
                    accessibilityState={{ selected: on, disabled: off }}
                    disabled={off}
                    onPress={() => {
                      tick();
                      setSize(s.size);
                      setNeedSize(false);
                    }}
                    className={cn(
                      "min-h-[48px] min-w-[56px] items-center justify-center rounded-control border px-inset",
                      on ? "border-primary bg-primary" : "border-border bg-background active:bg-secondary",
                      off && "opacity-30",
                    )}
                  >
                    <Text className={cn("font-heading text-[15px]", on ? "text-primary-foreground" : "text-foreground")} style={off ? { textDecorationLine: "line-through" } : undefined}>
                      {s.size}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {needSize ? (
              <Text accessibilityLiveRegion="polite" className="font-body-medium text-[13px] text-destructive">
                Pick a size first.
              </Text>
            ) : null}
          </View>

          {product.description ? <Text className="font-body text-[17px] leading-[26px] text-foreground">{product.description}</Text> : null}
        </View>
      </ScrollView>
      <View className="bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + 12 }}>
        <Btn disabled={soldOut} onPress={addToBag} style={{ width: "100%", maxWidth: READABLE_WIDTH - 40, alignSelf: "center" }}>
          {soldOut ? "Sold out" : "Add to bag"}
        </Btn>
      </View>
    </View>
  );
}
