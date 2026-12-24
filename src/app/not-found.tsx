import Link from "next/link";
import { EmptyState } from "@/components/nav";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <EmptyState title="We couldn't find that" action={<Button asChild><Link href="/">Go home</Link></Button>}>
      It may have been removed, or it isn&apos;t available on this profile.
    </EmptyState>
  );
}
