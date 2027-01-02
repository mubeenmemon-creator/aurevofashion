import { router } from "expo-router";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View, type TextInputInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Btn, Field, Notice } from "@/components/aurevo/ui";
import { ApiError, createOrder, type CreateOrderInput } from "@/lib/api.gen";
import { useBag } from "@/lib/bag";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { normalizePkPhone } from "@/lib/phone";
import { formatRs } from "@/lib/pricing";
import { useStore } from "@/lib/store";

type Errors = Partial<Record<"name" | "phone" | "address" | "city", string>>;
const SIZES = ["S", "M", "L", "XL"] as const;
const isSize = (value: string): value is (typeof SIZES)[number] => (SIZES as readonly string[]).includes(value);

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <View className="flex-row items-baseline justify-between gap-item">
      <Text className={strong ? "flex-1 font-heading text-[17px] text-foreground" : "flex-1 font-body text-[15px] text-muted-foreground"}>{label}</Text>
      <Text className={strong ? "font-display text-[22px] text-foreground" : "font-body text-[15px] text-foreground"} style={{ fontVariant: ["tabular-nums"] }}>
        {value}
      </Text>
    </View>
  );
}

export default function CheckoutScreen() {
  const { lines, totals, clear, setLastOrder } = useBag();
  const { reload } = useStore();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const phoneRef = useRef<TextInputInstance>(null);
  const addressRef = useRef<TextInputInstance>(null);
  const cityRef = useRef<TextInputInstance>(null);

  // Typing in a field clears its own message.
  const edit = (field: keyof Errors, set: (text: string) => void, text: string) => {
    set(text);
    if (errors[field]) setErrors(({ [field]: _gone, ...rest }) => rest);
  };

  const buyable = lines.filter((line) => line.available);

  const place = async () => {
    const found: Errors = {};
    if (name.trim().length < 2) found.name = "Enter your full name.";
    const cleanPhone = normalizePkPhone(phone);
    if (!cleanPhone) found.phone = "Enter a Pakistani mobile number, like 03001234567.";
    if (address.trim().length < 8) found.address = "Enter your full delivery address.";
    if (city.trim().length < 2) found.city = "Enter your city.";
    setErrors(found);
    setFailure(null);
    if (!cleanPhone || Object.keys(found).length > 0) return;

    const items: CreateOrderInput["items"] = [];
    for (const line of buyable) {
      if (isSize(line.size)) items.push({ productId: line.productId, size: line.size, quantity: line.quantity });
    }
    if (items.length === 0) return;

    setBusy(true);
    try {
      const customer = { name: name.trim(), phone: cleanPhone, address: address.trim(), city: city.trim() };
      const order = await createOrder({ ...customer, paymentMethod: "cod", items });
      setLastOrder({ order, phone: cleanPhone, customer });
      clear();
      success();
      void reload();
      router.replace("/order-placed");
    } catch (cause) {
      const body = cause instanceof ApiError ? (cause.body as { error?: unknown } | null) : null;
      const message = cause instanceof ApiError && cause.status < 500 && typeof body?.error === "string" && body.error !== "Invalid input" ? body.error : null;
      setFailure(message ?? "Your order wasn’t placed. Check your connection and try again.");
      if (cause instanceof ApiError && cause.status === 409) void reload();
    } finally {
      setBusy(false);
    }
  };

  if (buyable.length === 0) {
    return (
      <View className="flex-1 bg-background">
        <Notice title="Your bag is empty." body="Add a piece before you check out." action={<Btn onPress={() => router.navigate("/")}>Shop the latest</Btn>} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="bg-background"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ ...readable, padding: 20, paddingBottom: insets.bottom + 32, gap: 32 }}
      >
        <View className="gap-item">
          <Field label="Full name" value={name} onChangeText={(text) => edit("name", setName, text)} error={errors.name ?? null} autoComplete="name" textContentType="name" autoCapitalize="words" returnKeyType="next" onSubmitEditing={() => phoneRef.current?.focus()} />
          <Field ref={phoneRef} label="Phone" value={phone} onChangeText={(text) => edit("phone", setPhone, text)} error={errors.phone ?? null} placeholder="03001234567" keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" />
          <Field ref={addressRef} label="Address" value={address} onChangeText={(text) => edit("address", setAddress, text)} error={errors.address ?? null} placeholder="House, street, area" autoComplete="street-address" textContentType="fullStreetAddress" returnKeyType="next" onSubmitEditing={() => cityRef.current?.focus()} />
          <Field ref={cityRef} label="City" value={city} onChangeText={(text) => edit("city", setCity, text)} error={errors.city ?? null} autoComplete="postal-address-locality" textContentType="addressCity" autoCapitalize="words" returnKeyType="done" />
        </View>

        <View className="gap-stack">
          <Text accessibilityRole="header" className="font-heading text-[17px] text-foreground">
            Your order
          </Text>
          {buyable.map((line) => (
            <Row key={line.key} label={`${line.name} · Size ${line.size} · Qty ${line.quantity}`} value={formatRs(line.price * line.quantity)} />
          ))}
          <View className="mt-stack gap-stack border-t-hairline border-border pt-item">
            <Row label="Subtotal" value={formatRs(totals.subtotal)} />
            {totals.discount > 0 ? <Row label="Bundle discount (10%)" value={`−${formatRs(totals.discount)}`} /> : null}
            <Row label="Delivery" value={totals.delivery === 0 ? "Free" : formatRs(totals.delivery)} />
            <Row label="Total" value={formatRs(totals.total)} strong />
          </View>
        </View>

        <View className="gap-stack">
          {failure ? (
            <Text accessibilityLiveRegion="assertive" className="font-body-medium text-[15px] leading-[20px] text-destructive">
              {failure}
            </Text>
          ) : null}
          <Btn busy={busy} onPress={() => void place()}>
            Place order
          </Btn>
          <Text className="text-center font-body text-[13px] text-muted-foreground">Cash on Delivery. You pay when it arrives.</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
