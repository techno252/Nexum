import { TitleSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <div role="status">
      <span className="sr-only">Loading</span>
      <TitleSkeleton />
    </div>
  );
}
