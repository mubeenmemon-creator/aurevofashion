import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { formatRs } from "@/lib/format";
import { removeUnusedPhotos, uploadPhoto } from "@/lib/photos";

export const Route = createFileRoute("/admin/products")({ component: Products });

const SIZES = ["S", "M", "L", "XL"] as const;
type Size = (typeof SIZES)[number];

interface Photo {
  id: string;
  url: string;
  path: string | null;
}

interface ProductForm {
  id: string | null;
  name: string;
  description: string;
  price: string;
  compareAt: string;
  categoryId: string;
  soldOut: boolean;
  published: boolean;
  sizes: Record<Size, { on: boolean; stock: string }>;
  photos: Photo[];
  removed: Photo[];
  files: File[];
}

async function fetchProducts() {
  const { data, error } = await supabase
    .from("products")
    .select(
      "id, name, description, price, compare_at_price, category_id, sold_out, published, created_at, product_images(id, url, path, sort_order), product_sizes(size, stock)",
    )
    .order("created_at", { ascending: false })
    .order("id")
    .limit(1000);
  if (error) throw error;
  return data;
}
type ProductRow = Awaited<ReturnType<typeof fetchProducts>>[number];

const sortedPhotos = (product: ProductRow) => [...product.product_images].sort((a, b) => a.sort_order - b.sort_order);

function emptyForm(categoryId: string): ProductForm {
  return {
    id: null,
    name: "",
    description: "",
    price: "",
    compareAt: "",
    categoryId,
    soldOut: false,
    published: true,
    sizes: { S: { on: true, stock: "0" }, M: { on: true, stock: "0" }, L: { on: true, stock: "0" }, XL: { on: true, stock: "0" } },
    photos: [],
    removed: [],
    files: [],
  };
}

function toForm(product: ProductRow): ProductForm {
  const form = emptyForm(product.category_id);
  for (const size of SIZES) {
    const row = product.product_sizes.find((s) => s.size === size);
    form.sizes[size] = { on: Boolean(row), stock: String(row?.stock ?? 0) };
  }
  return {
    ...form,
    id: product.id,
    name: product.name,
    description: product.description,
    price: String(product.price),
    compareAt: product.compare_at_price == null ? "" : String(product.compare_at_price),
    soldOut: product.sold_out,
    published: product.published,
    photos: sortedPhotos(product).map(({ id, url, path }) => ({ id, url, path })),
  };
}

async function saveProduct(form: ProductForm) {
  const price = Number(form.price);
  const compareAt = form.compareAt.trim() === "" ? null : Number(form.compareAt);
  if (!form.name.trim()) throw new Error("Give the product a name.");
  if (!Number.isInteger(price) || price < 0) throw new Error("Enter the price in whole rupees.");
  if (compareAt !== null && (!Number.isInteger(compareAt) || compareAt < 0)) throw new Error("Enter the compare-at price in whole rupees.");
  if (!form.categoryId) throw new Error("Choose a category.");
  const sizes = SIZES.filter((size) => form.sizes[size].on).map((size) => ({ size, stock: Number(form.sizes[size].stock) }));
  if (sizes.some((s) => !Number.isInteger(s.stock) || s.stock < 0)) throw new Error("Stock must be a whole number.");

  const row = {
    name: form.name.trim(),
    description: form.description.trim(),
    price,
    compare_at_price: compareAt,
    category_id: form.categoryId,
    sold_out: form.soldOut,
    published: form.published,
  };
  let id = form.id;
  if (id) {
    const { error } = await supabase.from("products").update(row).eq("id", id);
    if (error) throw error;
  } else {
    const { data, error } = await supabase.from("products").insert(row).select("id").single();
    if (error) throw error;
    id = data.id;
  }

  const off = SIZES.filter((size) => !form.sizes[size].on);
  if (off.length > 0) {
    const { error } = await supabase.from("product_sizes").delete().eq("product_id", id).in("size", off);
    if (error) throw error;
  }
  if (sizes.length > 0) {
    const productId = id;
    const { error } = await supabase.from("product_sizes").upsert(sizes.map((s) => ({ product_id: productId, ...s })));
    if (error) throw error;
  }

  if (form.removed.length > 0) {
    const { error } = await supabase.from("product_images").delete().in("id", form.removed.map((p) => p.id));
    if (error) throw error;
    await removeUnusedPhotos(form.removed.map((p) => p.path));
  }
  let order = form.photos.length;
  for (const file of form.files) {
    const { path, url } = await uploadPhoto(`products/${id}`, file);
    const { error } = await supabase.from("product_images").insert({ product_id: id, path, url, sort_order: order++ });
    if (error) throw error;
  }
}

async function duplicateProduct(product: ProductRow) {
  const { data, error } = await supabase
    .from("products")
    .insert({
      name: `${product.name} (copy)`,
      description: product.description,
      price: product.price,
      compare_at_price: product.compare_at_price,
      category_id: product.category_id,
      sold_out: product.sold_out,
      published: false,
    })
    .select("id")
    .single();
  if (error) throw error;
  if (product.product_sizes.length > 0) {
    const sizes = await supabase.from("product_sizes").insert(product.product_sizes.map((s) => ({ product_id: data.id, size: s.size, stock: s.stock })));
    if (sizes.error) throw sizes.error;
  }
  if (product.product_images.length > 0) {
    const photos = await supabase
      .from("product_images")
      .insert(product.product_images.map((p) => ({ product_id: data.id, url: p.url, path: p.path, sort_order: p.sort_order })));
    if (photos.error) throw photos.error;
  }
}

async function deleteProduct(product: ProductRow) {
  const { error } = await supabase.from("products").delete().eq("id", product.id);
  if (error) throw error;
  await removeUnusedPhotos(product.product_images.map((p) => p.path));
}

function Products() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<ProductForm | null>(null);
  const [deleting, setDeleting] = useState<ProductRow | null>(null);
  const products = useQuery({ queryKey: ["admin", "products"], queryFn: fetchProducts });
  const categories = useQuery({
    queryKey: ["admin", "categories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("id, name").order("sort_order");
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin"] });
  const fail = (fallback: string) => (error: unknown) => toast.error(error instanceof Error ? error.message : fallback);

  const save = useMutation({
    mutationFn: saveProduct,
    onSuccess: () => {
      setForm(null);
      toast.success("Product saved");
      return refresh();
    },
    onError: fail("The product could not be saved."),
  });
  const duplicate = useMutation({
    mutationFn: duplicateProduct,
    onSuccess: () => {
      toast.success("Copy saved as a draft");
      return refresh();
    },
    onError: fail("The product could not be duplicated."),
  });
  const remove = useMutation({
    mutationFn: deleteProduct,
    onSuccess: () => {
      setDeleting(null);
      toast.success("Product deleted");
      return refresh();
    },
    onError: fail("The product could not be deleted."),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (form) save.mutate(form);
  };
  const categoryName = (id: string) => categories.data?.find((c) => c.id === id)?.name ?? "";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-black tracking-tight">Products</h1>
        <Button disabled={!categories.data} onClick={() => setForm(emptyForm(categories.data?.[0]?.id ?? ""))}>
          Add product
        </Button>
      </div>
      {products.isError && <p role="alert" className="text-sm text-destructive">Products didn’t load. Refresh to try again.</p>}
      {products.isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : products.data && products.data.length > 0 ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {products.data.map((product) => {
            const photo = sortedPhotos(product)[0];
            return (
              <li key={product.id} className="grid grid-cols-[88px_minmax(0,1fr)] gap-3 border border-border p-3">
                <div className="aspect-[4/5] overflow-hidden bg-secondary">
                  {photo && <img src={photo.url} alt={product.name} loading="lazy" className="h-full w-full object-cover" />}
                </div>
                <div className="min-w-0 space-y-2">
                  <div>
                    <p className="truncate font-medium">{product.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatRs(product.price)} · {categoryName(product.category_id)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <Badge variant={product.published ? "default" : "secondary"}>{product.published ? "Published" : "Draft"}</Badge>
                    {product.sold_out && <Badge variant="outline">Sold out</Badge>}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <Button variant="outline" size="sm" onClick={() => setForm(toForm(product))}>
                      Edit
                    </Button>
                    <Button variant="ghost" size="sm" disabled={duplicate.isPending} onClick={() => duplicate.mutate(product)}>
                      Duplicate
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setDeleting(product)}>
                      Delete
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="border border-border p-6 text-sm text-muted-foreground">
          No products yet. Add your first piece and it shows in the app straight away.
        </p>
      )}

      <Dialog open={form !== null} onOpenChange={(open) => !open && setForm(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{form?.id ? "Edit product" : "Add product"}</DialogTitle>
              <DialogDescription>Published products appear in the app as soon as you save.</DialogDescription>
            </DialogHeader>
            {form && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="product-name">Name</Label>
                  <Input id="product-name" required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="product-description">Description</Label>
                  <Textarea id="product-description" rows={3} maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="product-price">Price (Rs.)</Label>
                    <Input id="product-price" inputMode="numeric" required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="product-compare">Compare-at (optional)</Label>
                    <Input id="product-compare" inputMode="numeric" value={form.compareAt} onChange={(e) => setForm({ ...form, compareAt: e.target.value })} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="product-category">Category</Label>
                  <Select value={form.categoryId} onValueChange={(categoryId) => setForm({ ...form, categoryId })}>
                    <SelectTrigger id="product-category">
                      <SelectValue placeholder="Choose a category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.data?.map((category) => (
                        <SelectItem key={category.id} value={category.id}>
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium">Sizes and stock</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {SIZES.map((size) => (
                      <div key={size} className="flex items-center gap-2 border border-border p-2">
                        <Checkbox
                          id={`size-${size}`}
                          checked={form.sizes[size].on}
                          onCheckedChange={(on) => setForm({ ...form, sizes: { ...form.sizes, [size]: { ...form.sizes[size], on: on === true } } })}
                        />
                        <Label htmlFor={`size-${size}`} className="w-8">
                          {size}
                        </Label>
                        <Input
                          aria-label={`Stock for size ${size}`}
                          inputMode="numeric"
                          disabled={!form.sizes[size].on}
                          value={form.sizes[size].stock}
                          onChange={(e) => setForm({ ...form, sizes: { ...form.sizes, [size]: { ...form.sizes[size], stock: e.target.value } } })}
                        />
                      </div>
                    ))}
                  </div>
                </fieldset>
                <div className="space-y-2">
                  <Label htmlFor="product-photos">Photos</Label>
                  {form.photos.length > 0 && (
                    <ul className="flex flex-wrap gap-2">
                      {form.photos.map((photo) => (
                        <li key={photo.id} className="relative h-24 w-20 overflow-hidden bg-secondary">
                          <img src={photo.url} alt="Product" className="h-full w-full object-cover" />
                          <button
                            type="button"
                            aria-label="Remove photo"
                            className="absolute top-1 right-1 bg-background px-1.5 text-sm leading-6"
                            onClick={() => setForm({ ...form, photos: form.photos.filter((p) => p.id !== photo.id), removed: [...form.removed, photo] })}
                          >
                            ×
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <Input
                    id="product-photos"
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => setForm({ ...form, files: Array.from(e.target.files ?? []) })}
                  />
                  <p className="text-xs text-muted-foreground">
                    {form.files.length > 0 ? `${form.files.length} new photo(s) will be resized and added.` : "Photos are resized automatically."}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="product-published">Published</Label>
                  <Switch id="product-published" checked={form.published} onCheckedChange={(published) => setForm({ ...form, published })} />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="product-soldout">Sold out</Label>
                  <Switch id="product-soldout" checked={form.soldOut} onCheckedChange={(soldOut) => setForm({ ...form, soldOut })} />
                </div>
              </>
            )}
            <DialogFooter>
              <Button type="submit" disabled={save.isPending}>
                {save.isPending ? "Saving…" : "Save product"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleting?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              It leaves the app and its photos are removed. Past orders keep the product’s name and price.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleting && remove.mutate(deleting)}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
