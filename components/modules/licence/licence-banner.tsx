"use client";

import Link from "next/link";
import { AlertTriangle, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { ROUTES } from "@/lib/constants";
import { useLicence } from "./useLicence";
import { licenceNotice } from "./licence-text";

/**
 * A thin line above every page while the licence needs attention: the trial,
 * the last 30 days of a licence, its grace period, and read-only. An
 * administrator gets the link to install a licence; others are told who can.
 */
export function LicenceBanner({ isAdmin }: Readonly<{ isAdmin: boolean }>) {
  const { data } = useLicence();
  const notice = data ? licenceNotice(data) : null;
  if (!notice) return null;
  const Icon = notice.tone === "danger" ? AlertTriangle : Info;

  return (
    <div
      role="status"
      data-testid="licence-banner"
      className={cn(
        "flex flex-wrap items-center gap-x-2 gap-y-1 border-b px-4 py-2 text-sm",
        notice.tone === "danger" ? "bg-destructive/10 text-destructive" : "bg-muted text-foreground",
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      <span>{notice.text}</span>
      {isAdmin ? (
        <Link href={ROUTES.ADMIN_LICENCE} className="font-medium underline underline-offset-4">
          Installer une licence
        </Link>
      ) : (
        <span className="text-muted-foreground">Un administrateur peut installer la licence.</span>
      )}
    </div>
  );
}
