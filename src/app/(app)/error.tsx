"use client";

import { EmptyState } from "@/components/nav";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="gutter pt-24">
      <EmptyState title="This page didn't load" action={<Button onClick={reset}>Try again</Button>}>
        Something went wrong on our side. Your watchlist and progress are safe.
      </EmptyState>
    </div>
  );
}
