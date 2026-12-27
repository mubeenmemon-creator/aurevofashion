import { Image } from "expo-image";
import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, RefreshControl, Text, View, type FlatListInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HeroMedia } from "@/components/aurevo/HeroMedia";
import { Btn, Field, GoldStop, Notice, ProductCard, SectionTitle, Skeleton, Stars, Wordmark } from "@/components/aurevo/ui";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { ApiError, subscribe } from "@/lib/api.gen";
import { tick } from "@/lib/haptics";
import { useColumns } from "@/lib/layout";
import { useReduceMotion } from "@/lib/motion";
import { useStore, type Product } from "@/lib/store";
import { cn } from "@/lib/utils";

const categoryArt: Record<string, number> = {
  "t-shirts": require("../../assets/cat-t-shirts.jpg"),
  "hoodies-sweatshirts": require("../../assets/cat-hoodies-sweatshirts.jpg"),
  shirts: require("../../assets/cat-shirts.jpg"),
  "tank-tops": require("../../assets/cat-tank-tops.jpg"),
  trousers: require("../../assets/cat-trousers.jpg"),
  shorts: require("../../assets/cat-shorts.jpg"),
  "cargo-pants": require("../../assets/cat-cargo-pants.jpg"),
};

function Announcements({ messages }: { messages: string[] }) {
  const reduceMotion = useReduceMotion();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (reduceMotion || messages.length < 2) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % messages.length), 4000);
    return () => clearInterval(timer);
  }, [messages.length, reduceMotion]);
  const message = messages[index % Math.max(1, messages.length)];
  if (!message) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${message}. Tap for the next message.`}
      onPress={() => setIndex((i) => (i + 1) % messages.length)}
      className="min-h-[44px] items-center justify-center bg-[#151515] px-margin"
    >
      <Text numberOfLines={1} className="font-body-medium text-[13px] text-white">
        {message}
      </Text>
    </Pressable>
  );
}

function Newsletter() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
      setError("Enter a valid email address.");
      return;
    }
    setError(null);
    setState("busy");
    try {
      await subscribe({ email: value });
      setState("done");
    } catch (cause) {
      setState("idle");
      setError(cause instanceof ApiError && cause.status === 429 ? "Too many tries. Please try again later." : "We couldn’t sign you up. Please try again.");
    }
  };
  return (
    <View className="gap-item bg-card px-margin py-group">
      <SectionTitle>First to know.</SectionTitle>
      {state === "done" ? (
        <Text accessibilityLiveRegion="polite" className="font-body text-[15px] leading-[22px] text-foreground">
          You’re on the list. We’ll email you when new pieces land.
        </Text>
      ) : (
        <>
          <Text className="font-body text-[15px] leading-[22px] text-muted-foreground">New pieces and restocks, straight to your inbox.</Text>
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            error={error}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            placeholder="you@example.com"
            className="bg-background"
            onSubmitEditing={() => void submit()}
            returnKeyType="done"
          />
          <Btn onPress={() => void submit()} busy={state === "busy"}>
            Sign up
          </Btn>
        </>
      )}
    </View>
  );
}

export default function ShopScreen() {
  const { data, loading, error, reload } = useStore();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const { columns, width } = useColumns(150, 12, 20);
  const list = useRef<FlatListInstance<Product>>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [gridOffset, setGridOffset] = useState(0);

  const products = useMemo(
    () => (data?.products ?? []).filter((p) => !category || p.categoryId === category),
    [data, category],
  );
  const pick = (id: string | null) => {
    tick();
    setCategory(id);
  };
  const toGrid = () => list.current?.scrollToOffset({ offset: gridOffset, animated: true });

  const header = (
    <View>
      <View
        onLayout={(e) => setGridOffset(e.nativeEvent.layout.height)}
      >
        <Announcements messages={data?.settings.announcements ?? []} />
        <View className="min-h-[52px] items-center justify-center">
          <Wordmark />
        </View>

        <View style={{ aspectRatio: 4 / 5 }} className="bg-[#151515]">
          <HeroMedia image={data?.settings.heroImage ?? null} />
          <View className="absolute inset-x-0 bottom-0 gap-stack px-margin pb-group">
            <GoldStop onDark className="text-[52px] leading-[56px]">
              {data?.settings.heroHeadline ?? "Wear it first."}
            </GoldStop>
            <Text className="font-body text-[17px] leading-[22px] text-white">
              {data?.settings.heroSubtext ?? "New pieces, made in Pakistan. Your point of view."}
            </Text>
            <Btn variant="light" className="mt-stack self-start" onPress={toGrid}>
              Shop now
            </Btn>
          </View>
        </View>

        <SectionTitle className="px-margin pb-item pt-group">Shop by category</SectionTitle>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={data?.categories ?? []}
          keyExtractor={(c) => c.id}
          contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}
          renderItem={({ item }) => {
            const on = category === item.id;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={item.name}
                onPress={() => {
                  pick(on ? null : item.id);
                  toGrid();
                }}
                className="w-[76px] items-center gap-stack active:opacity-70"
              >
                <View className={cn("h-[72px] w-[72px] overflow-hidden rounded-full border-2", on ? "border-gold" : "border-transparent")}>
                  <Image source={categoryArt[item.slug]} contentFit="cover" style={{ flex: 1 }} accessibilityLabel="" />
                </View>
                <Text numberOfLines={2} className={cn("text-center text-[13px] leading-[16px] text-foreground", on ? "font-body-bold" : "font-body")}>
                  {item.name}
                </Text>
              </Pressable>
            );
          }}
        />

        <View className="mt-group flex-row gap-stack px-margin">
          {[
            { title: "Build your bundle", body: "Pick 3+ pieces, save 10%", go: toGrid },
            { title: "Find my size", body: "Chest and length chart", go: () => router.push("/size-chart") },
            { title: "Shop your vibe", body: "Browse by category", go: () => router.push("/search") },
          ].map((tile) => (
            <Pressable
              key={tile.title}
              accessibilityRole="button"
              accessibilityLabel={`${tile.title}. ${tile.body}`}
              onPress={tile.go}
              className="min-h-[104px] flex-1 justify-between rounded-control bg-card p-item active:bg-border"
            >
              <Text className="font-heading text-[15px] leading-[18px] text-foreground">{tile.title}</Text>
              <Text className="font-body text-[13px] leading-[16px] text-muted-foreground">{tile.body}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <SectionTitle className="px-margin pb-item pt-group">Latest pieces</SectionTitle>
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={[{ id: null as string | null, name: "All" }, ...(data?.categories ?? [])]}
        keyExtractor={(c) => c.id ?? "all"}
        contentContainerStyle={{ paddingHorizontal: 20, gap: 8, paddingBottom: 16 }}
        renderItem={({ item }) => {
          const on = category === item.id;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => pick(item.id)}
              className={cn("min-h-[44px] justify-center rounded-control border px-inset", on ? "border-primary bg-primary" : "border-border bg-background active:bg-secondary")}
            >
              <Text className={cn("font-body-medium text-[15px]", on ? "text-primary-foreground" : "text-foreground")}>{item.name}</Text>
            </Pressable>
          );
        }}
      />
    </View>
  );

  const empty = loading && !data ? (
    <View className="flex-row flex-wrap gap-item px-margin">
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={{ width }} className="gap-stack">
          <Skeleton className="aspect-[4/5]" />
          <Skeleton className="h-[16px] w-3/4" />
          <Skeleton className="h-[16px] w-1/3" />
        </View>
      ))}
    </View>
  ) : error && !data ? (
    <Notice
      title={error === "unavailable" ? "The shop isn’t available in this preview" : "The shop didn’t load"}
      body={error === "unavailable" ? "Open the main preview to see products." : "Check your connection and try again."}
      action={error === "failed" ? <Btn onPress={() => void reload()}>Try again</Btn> : undefined}
    />
  ) : (
    <Notice
      title="New pieces are on the way."
      body={category ? "Nothing in this category yet. Check back soon." : "Check back soon."}
      action={category ? <Btn variant="outline" onPress={() => pick(null)}>Show all pieces</Btn> : undefined}
    />
  );

  const footer = (
    <View className="mt-group gap-group">
      {data && data.reviewSummary.count > 0 ? (
        <View className="gap-item px-margin">
          <SectionTitle>Reviews</SectionTitle>
          <View className="flex-row items-center gap-stack">
            <Text className="font-display text-[28px] leading-[34px] text-foreground">{data.reviewSummary.average.toFixed(1)}</Text>
            <Stars rating={data.reviewSummary.average} size={16} />
            <Text className="font-body text-[15px] text-muted-foreground">
              {data.reviewSummary.count} {data.reviewSummary.count === 1 ? "review" : "reviews"}
            </Text>
          </View>
          {data.reviews.map((review) => (
            <View key={review.id} className="gap-stack rounded-control bg-card p-inset">
              <Stars rating={review.rating} />
              <Text className="font-body text-[15px] leading-[22px] text-foreground">“{review.body}”</Text>
              <Text className="font-body-medium text-[13px] text-muted-foreground">{review.author}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <Newsletter />
      <View className="items-center gap-inline px-margin">
        <Wordmark size={22} />
        <Text className="text-center font-body text-[13px] text-muted-foreground">Streetwear, made in Pakistan.</Text>
        <Text className="text-center font-body text-[13px] text-muted-foreground">© {new Date().getFullYear()} Aurevo</Text>
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <FlatList
        ref={list}
        key={columns}
        numColumns={columns}
        data={products}
        keyExtractor={(p) => p.id}
        className="bg-background"
        keyboardShouldPersistTaps="handled"
        onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.height)}
        refreshControl={<RefreshControl refreshing={loading && Boolean(data)} onRefresh={() => void reload()} />}
        columnWrapperStyle={columns > 1 ? { gap: 12, paddingHorizontal: 20 } : undefined}
        contentContainerStyle={{ paddingTop: insets.top, paddingBottom: (Platform.OS === "ios" ? 0 : insets.bottom) + clearance + 32, rowGap: 20, minHeight: headerHeight }}
        ListHeaderComponent={header}
        ListHeaderComponentStyle={{ marginBottom: -20 }}
        ListEmptyComponent={empty}
        ListFooterComponent={footer}
        renderItem={({ item }) => <ProductCard product={item} width={width} />}
      />
    </KeyboardAvoidingView>
  );
}
