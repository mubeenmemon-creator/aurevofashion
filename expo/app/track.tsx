import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Btn, Field } from "@/components/aurevo/ui";
import { ApiError, trackOrder, type TrackOrderOutput } from "@/lib/api.gen";
import { useBag } from "@/lib/bag";
import { readable } from "@/lib/layout";
import { normalizePkPhone } from "@/lib/phone";
import { formatRs } from "@/lib/pricing";

const STATUS: Record<string, string> = {
  new: "Order received",
  confirmed: "Confirmed",
  dispatched: "On its way",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export default function TrackScreen() {
  const { lastOrder } = useBag();
  const insets = useSafeAreaInsets();
  const [orderNumber, setOrderNumber] = useState(lastOrder?.order.orderNumber ?? "");
  const [phone, setPhone] = useState(lastOrder?.phone ?? "");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [result, setResult] = useState<TrackOrderOutput | null>(null);

  const check = async () => {
    setFailure(null);
    setResult(null);
    if (orderNumber.trim().length < 3) return setFailure("Enter your order number, like AUR-1042.");
    if (!normalizePkPhone(phone)) return setFailure("Enter the mobile number you ordered with, like 03001234567.");
    setBusy(true);
    try {
      setResult(await trackOrder({ orderNumber: orderNumber.trim(), phone: phone.trim() }));
    } catch (cause) {
      const body = cause instanceof ApiError ? (cause.body as { error?: unknown } | null) : null;
      const known = cause instanceof ApiError && [404, 429].includes(cause.status) && typeof body?.error === "string" ? body.error : null;
      setFailure(known ?? "We couldn’t check your order. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="bg-background"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ ...readable, padding: 20, paddingBottom: insets.bottom + 32, gap: 32 }}
      >
        <View className="gap-item">
          <Field label="Order number" value={orderNumber} onChangeText={setOrderNumber} placeholder="AUR-1042" autoCapitalize="characters" autoCorrect={false} />
          <Field label="Phone" value={phone} onChangeText={setPhone} placeholder="03001234567" keyboardType="phone-pad" autoComplete="tel" />
          {failure ? (
            <Text accessibilityLiveRegion="assertive" className="font-body-medium text-[15px] leading-[20px] text-destructive">
              {failure}
            </Text>
          ) : null}
          <Btn busy={busy} onPress={() => void check()}>
            Check status
          </Btn>
        </View>

        {result ? (
          <View className="gap-stack" accessibilityLiveRegion="polite">
            <Text className="font-body text-[15px] text-muted-foreground">{result.orderNumber}</Text>
            <Text accessibilityRole="header" className="font-display text-[34px] leading-[40px] text-foreground">
              {STATUS[result.status] ?? result.status}
            </Text>
            {result.items.map((item, index) => (
              <Text key={`${item.productName}:${item.size}:${index}`} className="font-body text-[15px] text-foreground">
                {item.productName} · Size {item.size} · Qty {item.quantity}
              </Text>
            ))}
            <Text className="font-body-medium text-[17px] text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              Total {formatRs(result.total)}, Cash on Delivery
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
