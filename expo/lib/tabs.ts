import type { AndroidSymbol, SFSymbol } from "expo-symbols";

// The app's places, shared by the phone tab bar and Quick view's.
export const tabs: {
  name: string;
  title: string;
  sf: { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
  web: AndroidSymbol;
}[] = [
  { name: "index", title: "Shop", sf: { default: "tshirt", selected: "tshirt.fill" }, md: "apparel", web: "apparel" },
  { name: "search", title: "Search", sf: { default: "magnifyingglass", selected: "magnifyingglass" }, md: "search", web: "search" },
  { name: "bag", title: "Bag", sf: { default: "bag", selected: "bag.fill" }, md: "shopping_bag", web: "shopping_bag" },
  { name: "more", title: "More", sf: { default: "line.3.horizontal", selected: "line.3.horizontal" }, md: "menu", web: "menu" },
];

export const accent = "#b0822f";
export const accentTint = "#f1e6d0";
