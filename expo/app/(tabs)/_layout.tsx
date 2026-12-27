import { NativeTabs } from "expo-router/native-tabs";

import { usePlatformTabsOptions } from "@/components/native";
import { useBag } from "@/lib/bag";
import { accent, tabs } from "@/lib/tabs";

export default function TabsLayout() {
  const options = usePlatformTabsOptions();
  const { count } = useBag();
  return (
    <NativeTabs {...options} tintColor={accent} labelVisibilityMode="labeled">
      {tabs.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
          <NativeTabs.Trigger.Label>{tab.title}</NativeTabs.Trigger.Label>
          {tab.name === "bag" && count > 0 ? <NativeTabs.Trigger.Badge>{String(count)}</NativeTabs.Trigger.Badge> : null}
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
