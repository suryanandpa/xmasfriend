"use client";

import {
  AlertCircle,
  ArrowRight,
  Check,
  LockKeyhole,
  ShieldCheck,
  X,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { organizerService } from "@/lib/services/organizer-service";
import {
  getServiceErrorMessage,
  MIN_DRAW_PARTICIPANTS,
  type Constraint,
  type ConstraintKind,
  type OrganizerRoom,
} from "@/lib/types";
import { cn } from "@/lib/utils/cn";

interface ConstraintManagerProps {
  room: OrganizerRoom;
  onRoomUpdated: (room: OrganizerRoom) => void;
}

function chipClass(kind: ConstraintKind): string {
  return kind === "fixed"
    ? "border-emerald-300/35 bg-emerald-400/10 text-emerald-100"
    : "border-crimson/45 bg-crimson/15 text-[#f3b4b4]";
}

function ruleLabel(constraint: Constraint): string {
  return `${constraint.giverName} → ${constraint.recipientName}`;
}

export function ConstraintManager({ room, onRoomUpdated }: ConstraintManagerProps) {
  const { toast } = useToast();
  const [giverId, setGiverId] = useState<string | null>(null);
  const [recipientId, setRecipientId] = useState<string | null>(null);
  const [busyKind, setBusyKind] = useState<ConstraintKind | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isFinalised = room.status === "finalised";
  const canEdit = room.canEditConstraints && room.status === "closed";
  const enoughPeople = room.participants.length >= MIN_DRAW_PARTICIPANTS;
  const validation = room.validation;
  const fixedCount = room.constraints.filter((rule) => rule.kind === "fixed").length;
  const blockedCount = room.constraints.length - fixedCount;

  const giver = room.participants.find((person) => person.id === giverId) ?? null;
  const recipient =
    room.participants.find((person) => person.id === recipientId) ?? null;
  const bothChosen = Boolean(giver && recipient && giver.id !== recipient.id);
  const busy = busyKind !== null || removingId !== null;

  const statusPill = isFinalised
    ? { tone: "good" as const, text: "Draw complete" }
    : !enoughPeople
      ? { tone: "muted" as const, text: "Need at least two people" }
      : !canEdit
        ? { tone: "muted" as const, text: "Close joining to add rules" }
        : validation.feasible
          ? { tone: "good" as const, text: "Ready to draw" }
          : {
              tone: "bad" as const,
              text: validation.reasons[0] ?? "Rules conflict",
            };

  const handlePillClick = (id: string) => {
    if (!canEdit || busy) return;
    setError(null);

    // Clicking an already selected pill deselects it.
    if (id === giverId) {
      setGiverId(null);
      return;
    }
    if (id === recipientId) {
      setRecipientId(null);
      return;
    }

    if (!giverId) {
      setGiverId(id);
      return;
    }
    // The giver cannot also be the recipient (self-pairing is blocked).
    if (id === giverId) return;
    setRecipientId(id);
  };

  const handleAddRule = async (kind: ConstraintKind) => {
    if (!canEdit || busy || !giver || !recipient || giver.id === recipient.id) return;
    setError(null);
    setBusyKind(kind);

    try {
      const nextRoom = await organizerService.addConstraint({
        kind,
        giverId: giver.id,
        recipientId: recipient.id,
      });
      onRoomUpdated(nextRoom);
      toast({
        title: kind === "fixed" ? "Fixed rule added" : "Blocked rule added",
        description:
          kind === "fixed"
            ? `${giver.name} must get ${recipient.name}.`
            : `${giver.name} can't get ${recipient.name}.`,
      });
      setGiverId(null);
      setRecipientId(null);
    } catch (addError) {
      setError(getServiceErrorMessage(addError));
    } finally {
      setBusyKind(null);
    }
  };

  const handleRemoveRule = async (constraint: Constraint) => {
    if (!canEdit || busy) return;
    setError(null);
    setRemovingId(constraint.id);

    try {
      const nextRoom = await organizerService.removeConstraint(constraint.id);
      onRoomUpdated(nextRoom);
      toast({
        title: "Rule removed",
        description: `${ruleLabel(constraint)} removed.`,
      });
    } catch (removeError) {
      const message = getServiceErrorMessage(removeError);
      setError(message);
      toast({ title: "Couldn’t remove that rule", description: message, variant: "error" });
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <Card className="relative overflow-hidden p-5 sm:p-7">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-gold/40 to-transparent"
      />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Rules</p>
          <h2 className="mt-2 font-serif text-[1.95rem] font-medium leading-[1.05] sm:text-[2.2rem]">
            Pair rules
          </h2>
        </div>
        <span
          role="status"
          aria-live="polite"
          className={cn(
            "mt-1 inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1.5 text-[0.7rem] font-semibold leading-tight",
            statusPill.tone === "good" &&
              "border-emerald-300/35 bg-emerald-400/10 text-emerald-100",
            statusPill.tone === "bad" &&
              "border-crimson/45 bg-crimson/15 text-[#f3b4b4]",
            statusPill.tone === "muted" &&
              "border-gold/20 bg-forest-950/45 text-sage",
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              "size-1.5 shrink-0 rounded-full",
              statusPill.tone === "good" && "bg-emerald-300",
              statusPill.tone === "bad" && "bg-[#f39a9a]",
              statusPill.tone === "muted" && "bg-gold/70",
            )}
          />
          <span className="min-w-0 break-words">{statusPill.text}</span>
        </span>
      </div>

      {/* Conflict reasons */}
      {!isFinalised && enoughPeople && !validation.feasible ? (
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-crimson/40 bg-crimson/10 px-4 py-3.5"
        >
          <p className="flex items-center gap-2 text-[0.82rem] font-medium leading-5 text-ivory">
            <AlertCircle aria-hidden="true" className="size-4 shrink-0 text-[#f3b4b4]" />
            These rules conflict.
          </p>
          <ul className="mt-2 space-y-1.5">
            {validation.reasons.map((reason) => (
              <li
                key={reason}
                className="flex items-start gap-2 text-[0.78rem] leading-5 text-[#f3b4b4]"
              >
                <span
                  aria-hidden="true"
                  className="mt-2 size-1 shrink-0 rounded-full bg-current"
                />
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Click-to-pair board */}
      <div className="mt-5 rounded-2xl border border-gold/15 bg-forest-950/35 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-serif text-[1.3rem] font-medium leading-tight text-ivory">
            {canEdit ? "Build a rule" : "Rule board"}
          </h3>
          {canEdit ? (
            <p className="text-[0.72rem] text-sage/75">
              {giver && recipient
                ? "Choose Fixed or Blocked below."
                : giver
                  ? "Now tap the recipient."
                  : "Tap the giver first."}
            </p>
          ) : null}
        </div>

        <div className="mt-3.5 grid gap-2 sm:grid-cols-2">
          {room.participants.map((person) => {
            const isGiver = person.id === giverId;
            const isRecipient = person.id === recipientId;
            const selected = isGiver || isRecipient;
            const isGiverWhilePickingRecipient =
              canEdit && Boolean(giver) && !recipient && person.id === giverId;

            return (
              <button
                key={person.id}
                type="button"
                onClick={() => handlePillClick(person.id)}
                disabled={!canEdit || busy}
                aria-pressed={selected}
                aria-label={
                  isGiver
                    ? `${person.name} (Giver — tap to deselect)`
                    : isRecipient
                      ? `${person.name} (Recipient — tap to deselect)`
                      : person.name
                }
                className={cn(
                  "group flex min-h-12 items-center justify-between gap-2 rounded-full border px-4 py-2 text-left text-[0.88rem] font-medium transition duration-200",
                  selected
                    ? isGiver
                      ? "border-gold/60 bg-gold/15 text-ivory shadow-[0_0_0_3px_rgba(214,184,120,0.12)]"
                      : "border-emerald-300/50 bg-emerald-400/12 text-ivory shadow-[0_0_0_3px_rgba(110,231,183,0.1)]"
                    : "border-gold/15 bg-forest-900/45 text-ivory/85 hover:border-gold/40 hover:bg-forest-800/70",
                  (!canEdit || busy) && "cursor-not-allowed opacity-55",
                  isGiverWhilePickingRecipient && "opacity-80",
                )}
              >
                <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                  {person.name}
                </span>
                {selected ? (
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2 py-0.5 text-[0.56rem] font-semibold uppercase tracking-[0.14em]",
                      isGiver
                        ? "bg-gold/20 text-gold-bright"
                        : "bg-emerald-400/20 text-emerald-100",
                    )}
                  >
                    {isGiver ? "Giver" : "Recipient"}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {room.participants.length === 0 ? (
          <p className="mt-3 text-[0.84rem] leading-6 text-sage">
            No one has joined yet.
          </p>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="mt-3.5 rounded-xl border border-crimson/40 bg-crimson/10 px-3.5 py-2.5 text-[0.82rem] leading-5 text-[#f3b4b4]"
          >
            {error}
          </p>
        ) : null}

        {canEdit ? (
          <>
            <div className="mt-4 flex min-h-11 flex-wrap items-center gap-2.5">
              <Button
                type="button"
                variant="gold"
                size="md"
                loading={busyKind === "fixed"}
                loadingLabel="Adding…"
                disabled={!bothChosen || busy}
                onClick={() => void handleAddRule("fixed")}
              >
                <Check aria-hidden="true" className="size-4" />
                Must Get (Fixed)
              </Button>
              <Button
                type="button"
                variant="outline"
                size="md"
                loading={busyKind === "forbidden"}
                loadingLabel="Adding…"
                disabled={!bothChosen || busy}
                onClick={() => void handleAddRule("forbidden")}
                className="border-crimson/45 text-[#f3b4b4] hover:border-crimson/70 hover:bg-crimson/15 hover:text-ivory"
              >
                <X aria-hidden="true" className="size-4" />
                Can’t Get (Blocked)
              </Button>
              {giver || recipient ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="md"
                  disabled={busy}
                  onClick={() => {
                    setGiverId(null);
                    setRecipientId(null);
                    setError(null);
                  }}
                >
                  Clear
                </Button>
              ) : null}
            </div>
            {giver ? (
              <p className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[0.78rem] text-sage">
                <span className="font-medium text-ivory">{giver.name}</span>
                {recipient ? (
                  <>
                    <ArrowRight aria-hidden="true" className="size-3.5 text-gold/75" />
                    <span className="font-medium text-ivory">{recipient.name}</span>
                  </>
                ) : (
                  <span className="text-sage/75">— someone can’t get themselves.</span>
                )}
              </p>
            ) : (
              <p className="mt-2.5 text-[0.78rem] leading-5 text-sage/75">
                Tap one person as Giver, then another as Recipient. Self-pairing is
                always blocked.
              </p>
            )}
          </>
        ) : (
          <p className="mt-3.5 flex items-start gap-2 rounded-xl border border-gold/12 bg-forest-900/40 px-3.5 py-2.5 text-[0.8rem] leading-5 text-sage">
            <LockKeyhole
              aria-hidden="true"
              className="mt-0.5 size-3.5 shrink-0 text-gold/70"
            />
            {isFinalised
              ? "The draw is complete. Rules are locked."
              : room.status === "open"
                ? "Set joining to Closed to edit rules."
                : !enoughPeople
                  ? "At least two people are needed before rules can be added."
                  : "Rules are locked right now."}
          </p>
        )}
      </div>

      {/* Active rules */}
      <div className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-serif text-[1.3rem] font-medium leading-tight text-ivory">
            Active rules
          </h3>
          {room.constraints.length > 0 ? (
            <span className="text-[0.72rem] text-sage/70">
              {fixedCount} fixed · {blockedCount} blocked
            </span>
          ) : null}
        </div>

        {room.constraints.length === 0 ? (
          <div className="mt-3.5 flex flex-col items-center rounded-2xl border border-dashed border-gold/20 bg-forest-950/25 px-5 py-7 text-center">
            <span className="grid size-11 place-items-center rounded-full border border-gold/20 bg-forest-800/60 text-gold/75">
              <ShieldCheck aria-hidden="true" className="size-5" strokeWidth={1.5} />
            </span>
            <p className="mt-3 font-serif text-[1.25rem] font-medium leading-tight text-ivory">
              No rules yet.
            </p>
            <p className="mt-1.5 max-w-xs text-[0.82rem] leading-5 text-sage">
              Without rules the draw is random, except no one gets themselves.
            </p>
          </div>
        ) : (
          <ul role="list" className="mt-3.5 flex flex-wrap gap-2">
            {room.constraints.map((constraint) => {
              const isRemoving = removingId === constraint.id;
              return (
                <li key={constraint.id} className="min-w-0 max-w-full">
                  <span
                    className={cn(
                      "inline-flex max-w-full items-center gap-2 rounded-full border py-1.5 pl-3.5 text-[0.82rem] font-medium leading-5",
                      canEdit ? "pr-1.5" : "pr-3.5",
                      chipClass(constraint.kind),
                    )}
                  >
                    <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                      {constraint.giverName} <span aria-hidden="true">→</span>{" "}
                      {constraint.recipientName}
                    </span>
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2 py-0.5 text-[0.54rem] font-semibold uppercase tracking-[0.13em]",
                        constraint.kind === "fixed"
                          ? "bg-emerald-300/20 text-emerald-50"
                          : "bg-crimson/25 text-[#ffd3d3]",
                      )}
                    >
                      {constraint.kind === "fixed" ? "Fixed" : "Blocked"}
                    </span>
                    {canEdit ? (
                      <button
                        type="button"
                        onClick={() => void handleRemoveRule(constraint)}
                        disabled={busy}
                        aria-label={`Remove rule: ${ruleLabel(constraint)}`}
                        title="Remove rule"
                        className="grid size-7 shrink-0 place-items-center rounded-full transition hover:bg-black/25 disabled:pointer-events-none disabled:opacity-40"
                      >
                        {isRemoving ? (
                          <span
                            aria-hidden="true"
                            className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
                          />
                        ) : (
                          <X aria-hidden="true" className="size-3.5" />
                        )}
                      </button>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Card>
  );
}
