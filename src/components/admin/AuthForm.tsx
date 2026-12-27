import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

import { Wordmark } from "./Wordmark";

type Mode = "signin" | "signup" | "forgot";

export function AuthForm() {
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/admin` },
        });
        if (error) throw error;
        setNotice("Check your email and open the confirmation link, then sign in here.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setNotice("If that email has an account, a reset link is on its way.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "That didn’t work. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const title = mode === "signin" ? "Owner sign in" : mode === "signup" ? "Create the owner account" : "Reset your password";

  return (
    <main className="flex min-h-screen items-center justify-center bg-secondary px-4 py-10">
      <form onSubmit={submit} className="w-full max-w-sm space-y-5 border border-border bg-background p-6">
        <div className="space-y-1">
          <Wordmark />
          <h1 className="font-display text-xl font-extrabold">{title}</h1>
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        {mode !== "forgot" && (
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        )}
        {notice && <p role="status" className="bg-secondary p-3 text-sm">{notice}</p>}
        <Button type="submit" className="h-11 w-full" disabled={busy}>
          {busy ? "Please wait…" : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}
        </Button>
        <div className="flex flex-wrap justify-between gap-2 text-sm">
          {mode !== "signin" && (
            <button type="button" className="underline underline-offset-4" onClick={() => setMode("signin")}>
              Back to sign in
            </button>
          )}
          {mode === "signin" && (
            <>
              <button type="button" className="underline underline-offset-4" onClick={() => setMode("signup")}>
                Create account
              </button>
              <button type="button" className="underline underline-offset-4" onClick={() => setMode("forgot")}>
                Forgot password?
              </button>
            </>
          )}
        </div>
      </form>
    </main>
  );
}
