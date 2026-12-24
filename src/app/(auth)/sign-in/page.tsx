import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { safePath } from "@/lib/utils";
import { googleEnabled } from "@/server/auth";

export const metadata: Metadata = { title: "Sign in" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return <AuthForm mode="sign-in" next={safePath((await searchParams).next)} google={googleEnabled} />;
}
