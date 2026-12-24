import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { safePath } from "@/lib/utils";
import { googleEnabled } from "@/server/auth";

export const metadata: Metadata = { title: "Create account" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return <AuthForm mode="sign-up" next={safePath((await searchParams).next)} google={googleEnabled} />;
}
