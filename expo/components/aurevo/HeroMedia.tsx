import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet } from "react-native";

import { mediaUrl } from "@/lib/store";

/** The opening banner: the owner's photo when one is set, otherwise Aurevo's own. */
export function HeroMedia({ image }: { image: string | null }) {
  const uri = mediaUrl(image);
  return (
    <>
      <Image
        source={uri ? { uri } : require("../../assets/hero.jpg")}
        accessibilityLabel="Two people wearing Aurevo streetwear"
        contentFit="cover"
        contentPosition="top"
        priority="high"
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient colors={["rgba(21,21,21,0)", "rgba(21,21,21,0.85)"]} locations={[0.45, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
    </>
  );
}
