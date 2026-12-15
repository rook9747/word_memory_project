import Link from "next/link";
import { APP_NAME } from "@/lib/constants";

export function Logo() {
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2.5">
      <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-lg font-extrabold tracking-tight text-on-primary">
        {APP_NAME.charAt(0)}
      </span>
      <span className="hidden text-xl font-extrabold tracking-tight text-ink sm:inline">{APP_NAME}</span>
    </Link>
  );
}
