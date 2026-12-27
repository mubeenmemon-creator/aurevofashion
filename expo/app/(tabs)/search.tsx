import { useMemo, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Field, Notice, ProductCard } from "@/components/aurevo/ui";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { tick } from "@/lib/haptics";
import { useColumns } from "@/lib/layout";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export default function SearchScreen() {
  const { data } = useStore();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const { columns, width } = useColumns(150, 12, 20);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.products ?? []).filter((p) => (!category || p.categoryId === category) && (!q || p.name.toLowerCase().includes(q)));
  }, [data, query, category]);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <FlatList
        key={columns}
        numColumns={columns}
        data={results}
        keyExtractor={(p) => p.id}
        className="bg-background"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        columnWrapperStyle={columns > 1 ? { gap: 12, paddingHorizontal: 20 } : undefined}
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: (Platform.OS === "ios" ? 0 : insets.bottom) + clearance + 32, rowGap: 20 }}
        ListHeaderComponent={
          <View className="gap-item">
            <Text accessibilityRole="header" className="px-margin font-display text-[34px] leading-[40px] text-foreground">
              Search
            </Text>
            <View className="px-margin">
              <Field label="Search pieces by name" value={query} onChangeText={setQuery} placeholder="Hoodie, cargo, tee…" autoCorrect={false} returnKeyType="search" clearButtonMode="while-editing" />
            </View>
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              data={[{ id: null as string | null, name: "All" }, ...(data?.categories ?? [])]}
              keyExtractor={(c) => c.id ?? "all"}
              contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
              renderItem={({ item }) => {
                const on = category === item.id;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    onPress={() => {
                      tick();
                      setCategory(item.id);
                    }}
                    className={cn("min-h-[44px] justify-center rounded-control border px-inset", on ? "border-primary bg-primary" : "border-border bg-background active:bg-secondary")}
                  >
                    <Text className={cn("font-body-medium text-[15px]", on ? "text-primary-foreground" : "text-foreground")}>{item.name}</Text>
                  </Pressable>
                );
              }}
            />
          </View>
        }
        ListEmptyComponent={
          <Notice
            title={query.trim() ? `Nothing matches “${query.trim()}”` : "New pieces are on the way."}
            body={query.trim() ? "Try another name or category." : "Check back soon."}
          />
        }
        renderItem={({ item }) => <ProductCard product={item} width={width} />}
      />
    </KeyboardAvoidingView>
  );
}
