import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/primitives";

export default function NotFound() {
  return (
    <EmptyState icon={<SearchX />} title="We couldn't find that page" className="mt-10">
      <p>It may have been moved, or you may not have access to it.</p>
      <Button asChild className="mt-4">
        <Link href="/projects">Back to projects</Link>
      </Button>
    </EmptyState>
  );
}
