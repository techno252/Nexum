"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { signIn, signUp } from "@/lib/auth-client";
import { Button } from "./ui/button";
import { Field, Input } from "./ui/field";

export function AuthForm({ mode, next, google }: { mode: "sign-in" | "sign-up"; next: string; google: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const joining = mode === "sign-up";
  const other = `${joining ? "/sign-in" : "/sign-up"}?next=${encodeURIComponent(next)}`;

  async function submit(form: FormData) {
    setPending(true);
    setError(null);
    const field = (k: string) => String(form.get(k) ?? "");
    const { error } = joining
      ? await signUp.email({ name: field("name"), email: field("email"), password: field("password") })
      : await signIn.email({ email: field("email"), password: field("password") });
    if (error) {
      setError(error.message ?? "That didn't work. Try again.");
      setPending(false);
    } else window.location.assign(next);
  }
  return (
    <div className="w-full max-w-sm">
      <h1 className="display text-3xl">{joining ? "Create your account" : "Sign in"}</h1>
      <form className="mt-8 space-y-4" onSubmit={(e) => { e.preventDefault(); void submit(new FormData(e.currentTarget)); }}>
        {joining && <Field label="Name"><Input name="name" autoComplete="given-name" required maxLength={60} /></Field>}
        <Field label="Email"><Input name="email" type="email" autoComplete="email" required /></Field>
        <Field label="Password" hint={joining ? "At least 8 characters. Never use a password from a streaming service." : undefined}>
          <Input name="password" type="password" autoComplete={joining ? "new-password" : "current-password"} required minLength={joining ? 8 : undefined} />
        </Field>
        {error && <p role="alert" className="animate-fade text-sm text-danger">{error}</p>}
        <Button type="submit" className="w-full" disabled={pending} aria-busy={pending}>
          {pending && <LoaderCircle aria-hidden className="animate-spin" />}{joining ? "Create account" : "Sign in"}
        </Button>
      </form>
      {google && <Button variant="glass" className="mt-3 w-full" onClick={() => void signIn.social({ provider: "google", callbackURL: next })}>Continue with Google</Button>}
      <p className="mt-6 text-sm text-muted">{joining ? "Already have an account?" : "New to Nexum?"} <Link href={other} className="font-semibold text-text underline underline-offset-4">{joining ? "Sign in" : "Create an account"}</Link></p>
    </div>
  );
}
