import { router } from "expo-router";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Btn, GoldStop, Notice } from "@/components/aurevo/ui";
import { useBag } from "@/lib/bag";
import { readable } from "@/lib/layout";
import { formatRs } from "@/lib/pricing";
import { whatsappUrl } from "@/lib/whatsapp";

export default function OrderPlacedScreen() {
  const { lastOrder } = useBag();
  const insets = useSafeAreaInsets();

  if (!lastOrder) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <Notice title="No order yet." action={<Btn onPress={() => router.navigate("/")}>Shop the latest</Btn>} />
      </View>
    );
  }

  const { order, customer } = lastOrder;
  const openWhatsapp = () => {
    if (!customer) return;
    const url = whatsappUrl(order, customer);
    // Quick view and browsers open WhatsApp in a new tab; phones hand the link to the WhatsApp app.
    if (Platform.OS === "web") void WebBrowser.openBrowserAsync(url);
    else void Linking.openURL(url);
  };

  return (
    <ScrollView className="bg-background" contentContainerStyle={{ ...readable, paddingTop: insets.top + 48, paddingHorizontal: 20, paddingBottom: insets.bottom + 32, gap: 32 }}>
      <View className="gap-stack">
        <GoldStop className="text-[34px] leading-[40px]">Order placed.</GoldStop>
        <Text className="font-body text-[17px] leading-[24px] text-muted-foreground">Your order number</Text>
        <Text selectable className="font-display text-[44px] leading-[52px] text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
          {order.orderNumber}
        </Text>
      </View>

      <View className="gap-stack">
        {order.items.map((item, index) => (
          <View key={`${item.productName}:${item.size}:${index}`} className="flex-row items-baseline justify-between gap-item">
            <Text className="flex-1 font-body text-[15px] text-foreground">
              {item.productName} · Size {item.size} · Qty {item.quantity}
            </Text>
            <Text className="font-body text-[15px] text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {formatRs(item.lineTotal)}
            </Text>
          </View>
        ))}
        <View className="mt-stack flex-row items-baseline justify-between border-t-hairline border-border pt-item">
          <Text className="font-heading text-[17px] text-foreground">Total, Cash on Delivery</Text>
          <Text className="font-display text-[22px] text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {formatRs(order.total)}
          </Text>
        </View>
      </View>

      <View className="gap-item">
        {customer ? (
          <>
            <Btn onPress={openWhatsapp}>Send order on WhatsApp</Btn>
            <Text className="text-center font-body text-[13px] leading-[18px] text-muted-foreground">
              Opens WhatsApp with your order details ready to send to Aurevo.
            </Text>
          </>
        ) : null}
        <Btn variant="outline" onPress={() => router.dismissTo("/")}>
          Keep shopping
        </Btn>
      </View>
    </ScrollView>
  );
}
