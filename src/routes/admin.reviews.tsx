import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/admin/reviews")({ component: Reviews });

interface ReviewForm {
  id: string | null;
  author: string;
  rating: string;
  body: string;
}

function Reviews() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<ReviewForm | null>(null);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin", "reviews"],
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("reviews")
        .select("id, author, rating, body, created_at")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return rows;
    },
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin", "reviews"] });

  const save = useMutation({
    mutationFn: async (value: ReviewForm) => {
      const row = { author: value.author.trim(), rating: Number(value.rating), body: value.body.trim() };
      if (!row.author || !row.body) throw new Error("Add a name and the review text.");
      const { error } = value.id
        ? await supabase.from("reviews").update(row).eq("id", value.id)
        : await supabase.from("reviews").insert(row);
      if (error) throw error;
    },
    onSuccess: () => {
      setForm(null);
      toast.success("Review saved");
      return refresh();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "The review could not be saved."),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("reviews").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: () => toast.error("The review could not be removed."),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (form) save.mutate(form);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-black tracking-tight">Reviews</h1>
        <Button onClick={() => setForm({ id: null, author: "", rating: "5", body: "" })}>Add review</Button>
      </div>
      {isError && <p role="alert" className="text-sm text-destructive">Reviews didn’t load. Refresh to try again.</p>}
      {isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : data && data.length > 0 ? (
        <ul className="space-y-3">
          {data.map((review) => (
            <li key={review.id} className="border border-border p-4">
              <p className="text-sm font-medium">
                {review.author} · <span className="text-gold">{"★".repeat(review.rating)}</span>
                <span className="sr-only">{review.rating} out of 5</span>
              </p>
              <p className="mt-1 text-sm text-muted-foreground">{review.body}</p>
              <div className="mt-3 flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setForm({ id: review.id, author: review.author, rating: String(review.rating), body: review.body })}
                >
                  Edit
                </Button>
                <Button variant="ghost" size="sm" onClick={() => remove.mutate(review.id)}>
                  Remove
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border border-border p-6 text-sm text-muted-foreground">
          No reviews yet. The reviews section appears in the app once you add the first one.
        </p>
      )}

      <Dialog open={form !== null} onOpenChange={(open) => !open && setForm(null)}>
        <DialogContent>
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{form?.id ? "Edit review" : "Add review"}</DialogTitle>
              <DialogDescription>Reviews show in the app with their star rating.</DialogDescription>
            </DialogHeader>
            {form && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="review-author">Customer name</Label>
                  <Input id="review-author" required maxLength={80} value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="review-rating">Rating</Label>
                  <Select value={form.rating} onValueChange={(rating) => setForm({ ...form, rating })}>
                    <SelectTrigger id="review-rating">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["5", "4", "3", "2", "1"].map((value) => (
                        <SelectItem key={value} value={value}>
                          {value} {value === "1" ? "star" : "stars"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="review-body">Review</Label>
                  <Textarea id="review-body" required maxLength={600} rows={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
                </div>
              </>
            )}
            <DialogFooter>
              <Button type="submit" disabled={save.isPending}>
                {save.isPending ? "Saving…" : "Save review"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
