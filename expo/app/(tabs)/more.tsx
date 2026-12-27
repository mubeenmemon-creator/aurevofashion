import { router, type Href } from "expo-router";
import { SymbolView } from "expo-symbols";
import * as WebBrowser from "expo-web-browser";
import { Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Wordmark } from "@/components/aurevo/ui";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { useBag } from "@/lib/bag";
import { INSTAGRAM_URL } from "@/lib/info";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

interface Item {
  label: string;
  detail?: string;
  href?: Href;
  url?: string;
}

function Group({ title, items }: { title: string; items: Item[] }) {
  const c = useThemeColors();
  return (
    <View>
      <Text accessibilityRole="header" className="pb-stack font-heading text-[17px] text-foreground">
        {title}
      </Text>
      {items.map((item, index) => (
        <Pressable
          key={item.label}
          accessibilityRole={item.url ? "link" : "button"}
          onPress={() => (item.url ? void WebBrowser.openBrowserAsync(item.url) : item.href ? router.push(item.href) : undefined)}
          className={`min-h-[52px] flex-row items-center justify-between gap-item active:bg-secondary ${index > 0 ? "border-t-hairline border-border" : ""}`}
        >
          <Text className="flex-1 font-body text-[17px] text-foreground">{item.label}</Text>
          {item.detail ? <Text className="font-body text-[15px] text-muted-foreground">{item.detail}</Text> : null}
          <SymbolView {...symbolProps("chevron.right")} size={14} tintColor={c.mutedForeground} />
        </Pressable>
      ))}
    </View>
  );
}

export default function MoreScreen() {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const { lastOrder } = useBag();
  const info = (slug: string): Href => ({ pathname: "/info/[slug]", params: { slug } });

  return (
    <ScrollView
      className="bg-background"
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: (Platform.OS === "ios" ? 0 : insets.bottom) + clearance + 32, gap: 32 }}
    >
      <Text accessibilityRole="header" className="font-display text-[34px] leading-[40px] text-foreground">
        More
      </Text>
      <Group
        title="Your order"
        items={[
          { label: "Track your order", ...(lastOrder ? { detail: lastOrder.order.orderNumber } : {}), href: "/track" },
          { label: "Size chart", href: "/size-chart" },
        ]}
      />
      <Group
        title="Support"
        items={[
          { label: "Contact", href: info("contact") },
          { label: "Shipping policy", href: info("shipping") },
          { label: "Return & exchange", href: info("returns") },
        ]}
      />
      <Group
        title="Info"
        items={[
          { label: "About us", href: info("about") },
          { label: "Terms", href: info("terms") },
          { label: "Privacy", href: info("privacy") },
          { label: "Instagram", url: INSTAGRAM_URL },
        ]}
      />
      <View className="items-center gap-inline">
        <Wordmark size={22} />
        <Text className="font-body text-[13px] text-muted-foreground">Streetwear, made in Pakistan.</Text>
      </View>
    </ScrollView>
  );
}
