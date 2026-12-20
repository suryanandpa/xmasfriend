"use client";

import { AlertCircle, ArrowRight } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { apiRequest } from "@/lib/services/api";

export const RESCUE_INVALID_MESSAGE =
  "This link has expired or was already used. Ask Surya for a new one.";

/**
 * Static, generic rescue opener. The token is never redeemed on page load —
 * only when the visitor taps the button — so chat link previews are safe.
 */
export function RescueOpen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("t") ?? "";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleOpen = async () => {
    if (busy) return;
    if (!token) {
      setError(RESCUE_INVALID_MESSAGE);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await apiRequest<{ ok: boolean }>("/api/rescue", {
        method: "POST",
        json: { token },
      });
      router.replace("/room");
    } catch {
      setError(RESCUE_INVALID_MESSAGE);
    } finally {
      setBusy(false);
    }
  };

  if (error || !token) {
    return (
      <p
        role="alert"
        className="mx-auto flex max-w-sm items-start gap-2.5 rounded-xl border border-crimson/40 bg-crimson/10 px-4 py-3 text-left text-[0.86rem] leading-6 text-[#f3b4b4]"
      >
        <AlertCircle aria-hidden="true" className="mt-1 size-4 shrink-0" />
        <span>{error ?? RESCUE_INVALID_MESSAGE}</span>
      </p>
    );
  }

  return (
    <Button
      variant="gold"
      size="lg"
      fullWidth
      loading={busy}
      loadingLabel="Opening…"
      onClick={() => void handleOpen()}
      className="group text-[1rem]"
    >
      Open My Page
      <ArrowRight
        aria-hidden="true"
        className="size-4 transition-transform duration-300 group-hover:translate-x-1"
      />
    </Button>
  );
}
