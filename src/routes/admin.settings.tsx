import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { getWhatsappSetup } from "@/lib/admin.functions";
import { uploadPhoto } from "@/lib/photos";

export const Route = createFileRoute("/admin/settings")({ component: Settings });

const SizeChart = z.array(z.object({ size: z.string(), chest: z.number(), length: z.number() }));

interface SettingsForm {
  announcements: string;
  heroHeadline: string;
  heroSubtext: string;
  heroImage: string | null;
  heroFile: File | null;
  deliveryCharge: string;
  freeDeliveryThreshold: string;
  sizeChart: { size: string; chest: string; length: string }[];
}

function Settings() {
  const queryClient = useQueryClient();
  const whatsappSetup = useServerFn(getWhatsappSetup);
  const [form, setForm] = useState<SettingsForm | null>(null);

  const settings = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("site_settings").select("*").eq("id", 1).single();
      if (error) throw error;
      return data;
    },
  });
  const whatsapp = useQuery({ queryKey: ["admin", "whatsapp"], queryFn: () => whatsappSetup() });

  useEffect(() => {
    const data = settings.data;
    if (!data) return;
    setForm({
      announcements: data.announcements.join("\n"),
      heroHeadline: data.hero_headline,
      heroSubtext: data.hero_subtext,
      heroImage: data.hero_image_url,
      heroFile: null,
      deliveryCharge: String(data.delivery_charge),
      freeDeliveryThreshold: data.free_delivery_threshold == null ? "" : String(data.free_delivery_threshold),
      sizeChart: SizeChart.catch([])
        .parse(data.size_chart)
        .map((row) => ({ size: row.size, chest: String(row.chest), length: String(row.length) })),
    });
  }, [settings.data]);

  const save = useMutation({
    mutationFn: async (value: SettingsForm) => {
      const deliveryCharge = Number(value.deliveryCharge);
      const threshold = value.freeDeliveryThreshold.trim() === "" ? null : Number(value.freeDeliveryThreshold);
      if (!Number.isInteger(deliveryCharge) || deliveryCharge < 0) throw new Error("Enter the delivery charge in whole rupees.");
      if (threshold !== null && (!Number.isInteger(threshold) || threshold < 0)) throw new Error("Enter the free-delivery amount in whole rupees.");
      const sizeChart = value.sizeChart.map((row) => ({ size: row.size, chest: Number(row.chest), length: Number(row.length) }));
      if (sizeChart.some((row) => !Number.isFinite(row.chest) || !Number.isFinite(row.length))) throw new Error("Size chart measurements must be numbers.");
      const heroImage = value.heroFile ? (await uploadPhoto("hero", value.heroFile)).url : value.heroImage;
      const { error } = await supabase
        .from("site_settings")
        .update({
          announcements: value.announcements.split("\n").map((line) => line.trim()).filter(Boolean),
          hero_headline: value.heroHeadline.trim(),
          hero_subtext: value.heroSubtext.trim(),
          hero_image_url: heroImage,
          delivery_charge: deliveryCharge,
          free_delivery_threshold: threshold,
          size_chart: sizeChart,
        })
        .eq("id", 1);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Settings saved");
      return queryClient.invalidateQueries({ queryKey: ["admin", "settings"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Settings could not be saved."),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (form) save.mutate(form);
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-black tracking-tight">Settings</h1>

      {whatsapp.data && !whatsapp.data.configured && (
        <div role="status" className="space-y-1 border border-gold bg-secondary p-4 text-sm">
          <p className="font-bold">WhatsApp order alerts are not set up yet</p>
          <p>
            Orders are still saved and show under Orders. To get a WhatsApp message for each one, add these to the
            project’s secrets: {whatsapp.data.missing.join(", ")}. Then submit the “new_order” message template to Meta;
            its exact text is in the project README.
          </p>
        </div>
      )}

      {settings.isError && <p role="alert" className="text-sm text-destructive">Settings didn’t load. Refresh to try again.</p>}
      {!form ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <form onSubmit={submit} className="space-y-6">
          <section className="space-y-3 border border-border p-4">
            <h2 className="font-display text-lg font-extrabold">Announcement bar</h2>
            <div className="space-y-2">
              <Label htmlFor="announcements">Messages (one per line)</Label>
              <Textarea id="announcements" rows={3} value={form.announcements} onChange={(e) => setForm({ ...form, announcements: e.target.value })} />
            </div>
          </section>

          <section className="space-y-3 border border-border p-4">
            <h2 className="font-display text-lg font-extrabold">Banner</h2>
            <div className="space-y-2">
              <Label htmlFor="hero-headline">Headline</Label>
              <Input id="hero-headline" maxLength={60} value={form.heroHeadline} onChange={(e) => setForm({ ...form, heroHeadline: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="hero-subtext">Subtext</Label>
              <Input id="hero-subtext" maxLength={140} value={form.heroSubtext} onChange={(e) => setForm({ ...form, heroSubtext: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="hero-image">Banner photo</Label>
              {form.heroImage && <img src={form.heroImage} alt="Current banner" className="h-40 w-32 object-cover" />}
              <Input id="hero-image" type="file" accept="image/*" onChange={(e) => setForm({ ...form, heroFile: e.target.files?.[0] ?? null })} />
              {form.heroImage && (
                <Button type="button" variant="ghost" size="sm" onClick={() => setForm({ ...form, heroImage: null, heroFile: null })}>
                  Use the default photo
                </Button>
              )}
            </div>
          </section>

          <section className="space-y-3 border border-border p-4">
            <h2 className="font-display text-lg font-extrabold">Delivery</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="delivery-charge">Delivery charge (Rs.)</Label>
                <Input id="delivery-charge" inputMode="numeric" required value={form.deliveryCharge} onChange={(e) => setForm({ ...form, deliveryCharge: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="free-threshold">Free delivery from (Rs., blank for never)</Label>
                <Input id="free-threshold" inputMode="numeric" value={form.freeDeliveryThreshold} onChange={(e) => setForm({ ...form, freeDeliveryThreshold: e.target.value })} />
              </div>
            </div>
          </section>

          <section className="space-y-3 border border-border p-4">
            <h2 className="font-display text-lg font-extrabold">Size chart (inches)</h2>
            <div className="grid grid-cols-[48px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 text-sm">
              <span className="text-muted-foreground">Size</span>
              <span className="text-muted-foreground">Chest width</span>
              <span className="text-muted-foreground">Length</span>
              {form.sizeChart.map((row, index) => {
                const update = (patch: Partial<SettingsForm["sizeChart"][number]>) =>
                  setForm({ ...form, sizeChart: form.sizeChart.map((r, i) => (i === index ? { ...r, ...patch } : r)) });
                return (
                  <div key={row.size} className="contents">
                    <span className="font-bold">{row.size}</span>
                    <Input aria-label={`Chest width for ${row.size}`} inputMode="decimal" value={row.chest} onChange={(e) => update({ chest: e.target.value })} />
                    <Input aria-label={`Length for ${row.size}`} inputMode="decimal" value={row.length} onChange={(e) => update({ length: e.target.value })} />
                  </div>
                );
              })}
            </div>
          </section>

          <Button type="submit" className="h-11 w-full sm:w-auto" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save settings"}
          </Button>
        </form>
      )}
    </div>
  );
}
