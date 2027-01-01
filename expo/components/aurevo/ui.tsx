import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import type { ReactNode, Ref } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View, type PressableProps, type TextInputInstance, type TextInputProps } from "react-native";

import { ZoomLink } from "@/components/ui/ZoomLink";
import { formatRs } from "@/lib/pricing";
import { mediaUrl, type Product } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

/** The brand mark: lowercase, heavy, closed by a gold full stop. */
export function Wordmark({ size = 26, onDark = false }: { size?: number; onDark?: boolean }) {
  return (
    <Text
      accessibilityRole="header"
      accessibilityLabel="Aurevo"
      className={cn("font-display", onDark ? "text-white" : "text-foreground")}
      style={{ fontSize: size, lineHeight: size * 1.2, letterSpacing: -size * 0.03 }}
    >
      aurevo<Text className="text-gold">.</Text>
    </Text>
  );
}

/** Text whose closing full stop is gold, as in the wordmark. */
export function GoldStop({ children, className, onDark = false }: { children: string; className?: string; onDark?: boolean }) {
  const stop = children.endsWith(".");
  return (
    <Text className={cn("font-display", onDark ? "text-white" : "text-foreground", className)}>
      {stop ? children.slice(0, -1) : children}
      {stop ? <Text className="text-gold">.</Text> : null}
    </Text>
  );
}

export function SectionTitle({ children, className }: { children: string; className?: string }) {
  return (
    <Text accessibilityRole="header" className={cn("font-heading text-[22px] leading-[28px] text-foreground", className)}>
      {children}
    </Text>
  );
}

interface BtnProps extends Omit<PressableProps, "children"> {
  children: string;
  variant?: "solid" | "outline" | "light";
  busy?: boolean;
}

/** Black, nearly square, gold while pressed. */
export function Btn({ children, variant = "solid", busy = false, disabled, className, ...props }: BtnProps) {
  const c = useThemeColors();
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(off), busy }}
      disabled={off}
      className={cn(
        "min-h-[52px] flex-row items-center justify-center gap-stack rounded-control px-5",
        variant === "solid" && "bg-primary active:bg-gold",
        variant === "outline" && "border border-foreground active:bg-secondary",
        variant === "light" && "bg-white active:bg-gold",
        off && "opacity-40",
        className,
      )}
      {...props}
    >
      {busy ? <ActivityIndicator color={variant === "solid" ? c.primaryForeground : c.foreground} /> : null}
      <Text
        className={cn(
          "font-heading text-[15px] uppercase",
          variant === "solid" && "text-primary-foreground",
          variant === "outline" && "text-foreground",
          variant === "light" && "text-[#151515]",
        )}
        style={{ letterSpacing: 0.8 }}
      >
        {children}
      </Text>
    </Pressable>
  );
}

interface FieldProps extends TextInputProps {
  label: string;
  error?: string | null;
  ref?: Ref<TextInputInstance>;
}

export function Field({ label, error, className, ref, ...props }: FieldProps) {
  const c = useThemeColors();
  return (
    <View className="gap-inline">
      <Text className="font-body-medium text-[13px] text-foreground">{label}</Text>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        placeholderTextColor={c.mutedForeground}
        className={cn(
          "min-h-[48px] rounded-control border bg-input px-inset py-item font-body text-[17px] text-foreground",
          error ? "border-destructive" : "border-border",
          className,
        )}
        {...props}
      />
      {error ? <Text className="font-body text-[13px] text-destructive">{error}</Text> : null}
    </View>
  );
}

export function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  const c = useThemeColors();
  return (
    <View className="flex-row gap-[2px]" accessibilityLabel={`${rating} out of 5 stars`} accessible>
      {[1, 2, 3, 4, 5].map((n) => (
        <SymbolView key={n} {...symbolProps(n <= Math.round(rating) ? "star.fill" : "star")} size={size} tintColor={n <= Math.round(rating) ? c.gold : c.border} />
      ))}
    </View>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <View className={cn("rounded-control bg-muted", className)} />;
}

export function Photo({ path, label, className, priority = false }: { path: string | null | undefined; label: string; className?: string; priority?: boolean }) {
  const uri = mediaUrl(path);
  return (
    <View className={cn("overflow-hidden bg-card", className)}>
      {uri ? (
        <Image source={{ uri }} accessibilityLabel={label} contentFit="cover" transition={200} priority={priority ? "high" : "normal"} style={{ flex: 1 }} />
      ) : null}
    </View>
  );
}

export function ProductCard({ product, width }: { product: Product; width: number }) {
  return (
    <ZoomLink href={{ pathname: "/product/[id]", params: { id: product.id } }} style={{ width }} accessibilityLabel={`${product.name}, ${formatRs(product.price)}${product.soldOut ? ", sold out" : ""}`}>
      <View>
        <Photo path={product.images[0]} label={product.name} className="aspect-[4/5] rounded-control" />
        {product.soldOut ? (
          <View className="absolute left-stack top-stack rounded-control bg-[#151515] px-stack py-inline">
            <Text className="font-heading text-[11px] uppercase text-white" style={{ letterSpacing: 0.6 }}>
              Sold out
            </Text>
          </View>
        ) : null}
      </View>
      <Text numberOfLines={2} className="mt-stack font-body-medium text-[15px] leading-[20px] text-foreground">
        {product.name}
      </Text>
      <View className="mt-inline flex-row items-baseline gap-stack">
        <Text className="font-body text-[15px] text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
          {formatRs(product.price)}
        </Text>
        {product.compareAtPrice && product.compareAtPrice > product.price ? (
          <Text className="font-body text-[13px] text-muted-foreground" style={{ textDecorationLine: "line-through" }}>
            {formatRs(product.compareAtPrice)}
          </Text>
        ) : null}
      </View>
    </ZoomLink>
  );
}

export function SizeChart({ rows }: { rows: { size: string; chest: number; length: number }[] }) {
  return (
    <View>
      <View className="flex-row py-stack">
        <Text className="w-[64px] font-body-medium text-[13px] text-muted-foreground">Size</Text>
        <Text className="flex-1 font-body-medium text-[13px] text-muted-foreground">Chest width</Text>
        <Text className="flex-1 font-body-medium text-[13px] text-muted-foreground">Length</Text>
      </View>
      {rows.map((row) => (
        <View key={row.size} className="flex-row border-t-hairline border-border py-item">
          <Text className="w-[64px] font-heading text-[17px] text-foreground">{row.size}</Text>
          <Text className="flex-1 font-body text-[17px] text-foreground">{row.chest} in</Text>
          <Text className="flex-1 font-body text-[17px] text-foreground">{row.length} in</Text>
        </View>
      ))}
    </View>
  );
}

export function Notice({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <View className="items-center gap-stack px-margin py-pause">
      <Text accessibilityRole="header" className="text-center font-heading text-[22px] leading-[28px] text-foreground">
        {title}
      </Text>
      {body ? <Text className="text-center font-body text-[15px] leading-[22px] text-muted-foreground">{body}</Text> : null}
      {action ? <View className="mt-item self-stretch">{action}</View> : null}
    </View>
  );
}
