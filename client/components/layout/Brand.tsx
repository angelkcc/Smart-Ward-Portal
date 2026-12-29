
"use client";

import Link from "next/link";
import Image from "next/image";
import { useI18n } from "@/context/I18nContext";

export function Brand({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n();

  return (
    <Link
      href="/"
      onClick={onNavigate}
      className="flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
    >
      <span className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white">
        <Image
          src="/images/ward-badge.webp"
          alt="Smart Ward Portal Logo"
          width={48}
          height={48}
          className="h-full w-full object-contain"
          priority
        />
      </span>

      <span className="leading-tight">
        <span className="block text-lg font-bold text-blue-950">
          {t("brand.name")}
        </span>
        <span className="block text-sm text-slate-600">
          {t("brand.sub")}
        </span>
      </span>
    </Link>
  );
}
