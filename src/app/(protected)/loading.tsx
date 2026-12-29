import { Spinner } from "@/components/ui/spinner";

export default function ProtectedLoading() {
  return (
    <div className="flex flex-1 items-center justify-center">
      <Spinner className="size-8 text-primary" />
    </div>
  );
}

