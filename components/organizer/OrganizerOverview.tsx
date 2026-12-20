"use client";

import { Check, Copy, Link2, LoaderCircle, LockKeyhole, Users, X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { participantNameKey } from "@/lib/group";
import { organizerService } from "@/lib/services/organizer-service";
import {
  getServiceErrorMessage,
  type OrganizerParticipant,
  type OrganizerRoom,
  type ParticipantIdentity,
} from "@/lib/types";
import { copyText } from "@/lib/utils/clipboard";
import { cn } from "@/lib/utils/cn";
import { initialsFor } from "@/lib/utils/names";

interface OrganizerOverviewProps {
  room: OrganizerRoom;
  me: ParticipantIdentity | null;
  onRoomUpdated: (room: OrganizerRoom) => void;
}

export function OrganizerOverview({ room, me, onRoomUpdated }: OrganizerOverviewProps) {
  const { toast } = useToast();
  // Server snapshot is empty (no window on the server); the browser snapshot is the site origin.
  const siteUrl = useSyncExternalStore(
    () => () => undefined,
    () => `${window.location.origin}/`,
    () => "",
  );
  const [copied, setCopied] = useState(false);
  const [joiningBusy, setJoiningBusy] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [rescueBusyId, setRescueBusyId] = useState<string | null>(null);
  const [rescueCopiedId, setRescueCopiedId] = useState<string | null>(null);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rescueCopiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
      if (rescueCopiedTimer.current) clearTimeout(rescueCopiedTimer.current);
    };
  }, []);

  const isFinalised = room.status === "finalised";
  const isOpen = room.status === "open";

  const handleCopy = async () => {
    if (!siteUrl) return;
    const success = await copyText(siteUrl);
    if (!success) {
      toast({
        title: "Couldn’t copy the link",
        description: "Select the link and copy it by hand instead.",
        variant: "error",
      });
      return;
    }
    setCopied(true);
    toast({
      title: "Link copied",
      description: "Send it to everyone you want in the group.",
    });
    if (copiedTimer.current) clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopied(false), 2200);
  };

  const handleJoiningChange = async (next: "open" | "closed") => {
    if (joiningBusy || isFinalised) return;
    if ((next === "open" && isOpen) || (next === "closed" && room.status === "closed")) {
      return;
    }
    setJoiningBusy(true);
    try {
      const nextRoom = await organizerService.setRegistration(next);
      onRoomUpdated(nextRoom);
      toast({
        title: next === "closed" ? "Joining is closed" : "Joining is open",
        description:
          next === "closed"
            ? "You can now add rules and start the draw."
            : "People can join with their name on the home page again.",
      });
    } catch (error) {
      toast({
        title: "Couldn’t update joining",
        description: getServiceErrorMessage(error),
        variant: "error",
      });
    } finally {
      setJoiningBusy(false);
    }
  };

  const handleCopyRescueLink = async (person: OrganizerParticipant) => {
    if (rescueBusyId) return;
    setRescueBusyId(person.id);
    try {
      const result = await organizerService.createRescueLink(person.id);
      const success = await copyText(result.url);
      if (!success) {
        toast({
          title: "Couldn’t copy the link",
          description: "Please try again in a moment.",
          variant: "error",
        });
        return;
      }
      setRescueCopiedId(person.id);
      toast({
        title: "Link copied",
        description: `Send this one-time link to ${person.name} privately.`,
      });
      if (rescueCopiedTimer.current) clearTimeout(rescueCopiedTimer.current);
      rescueCopiedTimer.current = setTimeout(() => setRescueCopiedId(null), 2200);
    } catch (error) {
      toast({
        title: "Couldn’t create the link",
        description: getServiceErrorMessage(error),
        variant: "error",
      });
    } finally {
      setRescueBusyId(null);
    }
  };

  const handleRemoveParticipant = async (person: OrganizerParticipant) => {
    if (removingId) return;
    setRemovingId(person.id);
    try {
      const nextRoom = await organizerService.removeParticipant(person.id);
      onRoomUpdated(nextRoom);
      setConfirmRemoveId(null);
      toast({
        title: `${person.name} removed`,
        description: "Any rules that mentioned them were removed too.",
      });
    } catch (error) {
      toast({
        title: "Couldn’t remove that person",
        description: getServiceErrorMessage(error),
        variant: "error",
      });
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <>
      {/* Share link + joining toggle */}
      <div className="relative overflow-hidden rounded-[1.75rem] border border-gold/15 bg-gradient-to-b from-forest-700/80 via-forest-700/65 to-forest-800/85 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.9)] backdrop-blur-sm">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-gold/70 to-transparent"
        />
        <div className="p-5 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="eyebrow">Share</p>
              <h2 className="mt-2 font-serif text-[1.95rem] font-medium leading-[1.05] sm:text-[2.2rem]">
                Send the link
              </h2>
            </div>
            <span className="mt-1 hidden size-11 shrink-0 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold sm:grid">
              <Link2 aria-hidden="true" className="size-[1.1rem]" />
            </span>
          </div>
          <p className="mt-2.5 text-[0.9rem] leading-6 text-sage">
            {isOpen
              ? "Anyone with this link can type their name and join."
              : "Joining is closed. The link still opens the site for people who joined."}
          </p>

          <div className="mt-5">
            <label
              htmlFor="organizer-site-link"
              className="mb-2 block text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-ivory/75"
            >
              Website link
            </label>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <div className="relative min-w-0 flex-1">
                <Link2
                  aria-hidden="true"
                  className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-gold/60"
                />
                <input
                  id="organizer-site-link"
                  type="text"
                  readOnly
                  value={siteUrl || "Preparing the link…"}
                  onFocus={(event) => event.currentTarget.select()}
                  aria-label="Website link"
                  className="h-[3.25rem] w-full rounded-xl border border-gold/20 bg-forest-950/55 pl-11 pr-3 text-[0.86rem] text-ivory outline-none transition hover:border-gold/35 focus:border-gold/65 focus:bg-forest-950/75 focus:ring-4 focus:ring-gold/10"
                />
              </div>
              <Button
                variant={copied ? "subtle" : "gold"}
                size="md"
                onClick={() => void handleCopy()}
                disabled={!siteUrl}
                aria-label={copied ? "Link copied" : "Copy link"}
                className="h-[3.25rem] shrink-0"
              >
                {copied ? (
                  <>
                    <Check aria-hidden="true" className="size-4" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy aria-hidden="true" className="size-4" />
                    Copy Link
                  </>
                )}
              </Button>
            </div>
          </div>

          <div className="fine-rule my-6" />

          {/* Joining Open / Closed segmented toggle */}
          <div className="flex flex-col gap-4 rounded-2xl border border-gold/12 bg-forest-950/40 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full border border-gold/20 bg-forest-800/70 text-gold">
                <LockKeyhole aria-hidden="true" className="size-4" />
              </span>
              <div>
                <p className="text-[0.86rem] font-medium leading-5 text-ivory">Joining</p>
                <p className="mt-1 max-w-md text-[0.8rem] leading-5 text-sage">
                  {isFinalised
                    ? "Locked. The draw is complete."
                    : isOpen
                      ? "People can join with their name on the home page."
                      : "Joining is closed. Open it again to let more people in."}
                </p>
              </div>
            </div>

            <div
              role="group"
              aria-label="Joining status"
              className="grid shrink-0 grid-cols-2 gap-1 rounded-full border border-gold/20 bg-forest-900/60 p-1"
            >
              <button
                type="button"
                onClick={() => void handleJoiningChange("open")}
                disabled={isFinalised || joiningBusy}
                aria-pressed={isOpen}
                className={cn(
                  "inline-flex h-9 min-w-[5.5rem] items-center justify-center rounded-full px-4 text-[0.78rem] font-semibold transition",
                  isOpen
                    ? "bg-gold text-forest-950 shadow-[0_8px_20px_-10px_rgba(214,184,120,0.9)]"
                    : "text-sage hover:text-ivory",
                  (isFinalised || joiningBusy) && "cursor-not-allowed opacity-60",
                )}
              >
                Open
              </button>
              <button
                type="button"
                onClick={() => void handleJoiningChange("closed")}
                disabled={isFinalised || joiningBusy}
                aria-pressed={!isOpen}
                className={cn(
                  "inline-flex h-9 min-w-[5.5rem] items-center justify-center rounded-full px-4 text-[0.78rem] font-semibold transition",
                  !isOpen
                    ? "bg-gold text-forest-950 shadow-[0_8px_20px_-10px_rgba(214,184,120,0.9)]"
                    : "text-sage hover:text-ivory",
                  (isFinalised || joiningBusy) && "cursor-not-allowed opacity-60",
                )}
              >
                Closed
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Participant list with remove */}
      <div className="relative mt-5 overflow-hidden rounded-[1.75rem] border border-gold/15 bg-gradient-to-b from-forest-700/75 to-forest-800/85 p-5 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.9)] backdrop-blur-sm sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-gold/40 to-transparent"
        />
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="eyebrow">People</p>
            <h2 className="mt-2 font-serif text-[1.95rem] font-medium leading-[1.05] sm:text-[2.2rem]">
              Joined ({room.participants.length})
            </h2>
          </div>
          <span className="mt-1 inline-flex shrink-0 items-center gap-1.5 rounded-full border border-gold/20 bg-forest-950/40 px-3 py-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.15em] text-gold/85">
            <Users aria-hidden="true" className="size-3" />
            {room.participants.length}
          </span>
        </div>
        <p className="mt-2.5 text-[0.86rem] leading-6 text-sage">
          {isFinalised
            ? "The list is locked because the draw is complete."
            : "Remove anyone who shouldn’t be in the draw. Removing someone also removes rules that mention them."}
        </p>

        {room.participants.length === 0 ? (
          <p className="mt-5 rounded-2xl border border-dashed border-gold/20 bg-forest-950/25 px-5 py-7 text-center text-[0.88rem] text-sage">
            No one has joined yet.
          </p>
        ) : (
          <ul role="list" className="mt-4 space-y-2">
            {room.participants.map((person, index) => {
              const isYou = me
                ? participantNameKey(me.name) === participantNameKey(person.name)
                : false;
              const isConfirming = confirmRemoveId === person.id;
              const isRemoving = removingId === person.id;

              return (
                <li
                  key={person.id}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl border px-3.5 py-2.5",
                    isYou
                      ? "border-gold/35 bg-gold/[0.075]"
                      : "border-gold/10 bg-forest-950/35",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid size-9 shrink-0 place-items-center rounded-full border font-serif text-[0.86rem] font-semibold",
                      index % 3 === 0 && "border-gold/25 bg-gold/10 text-gold-bright",
                      index % 3 === 1 && "border-ivory/15 bg-ivory/[0.07] text-ivory",
                      index % 3 === 2 && "border-gold/20 bg-forest-700/80 text-gold",
                    )}
                  >
                    {initialsFor(person.name)}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.9rem] font-medium leading-5 text-ivory">
                      <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                        {person.name}
                      </span>
                      {isYou ? (
                        <span className="inline-flex items-center rounded-full bg-gold/15 px-2 py-0.5 text-[0.57rem] font-semibold uppercase tracking-[0.15em] text-gold-bright">
                          You
                        </span>
                      ) : null}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleCopyRescueLink(person)}
                      disabled={rescueBusyId !== null}
                      aria-label={`Copy one-time link for ${person.name}`}
                      title="Copy one-time link"
                      className={cn(
                        "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full border px-2.5 text-[0.66rem] font-semibold uppercase tracking-[0.08em] transition disabled:pointer-events-none disabled:opacity-40",
                        rescueCopiedId === person.id
                          ? "border-gold/55 bg-gold/15 text-gold-bright"
                          : "border-gold/20 bg-forest-900/40 text-gold/85 hover:border-gold/45 hover:bg-gold/10 hover:text-ivory",
                      )}
                    >
                      {rescueCopiedId === person.id ? (
                        <Check aria-hidden="true" className="size-3.5" />
                      ) : rescueBusyId === person.id ? (
                        <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" />
                      ) : (
                        <Copy aria-hidden="true" className="size-3.5" />
                      )}
                      {rescueCopiedId === person.id ? "Copied!" : "Copy Link"}
                    </button>

                    {!isFinalised ? (
                      isConfirming ? (
                        <div className="flex shrink-0 items-center gap-1.5">
                          <Button
                            variant="danger"
                            size="sm"
                            loading={isRemoving}
                            loadingLabel="Removing…"
                            disabled={removingId !== null}
                            onClick={() => void handleRemoveParticipant(person)}
                          >
                            Remove
                          </Button>
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveId(null)}
                            disabled={isRemoving}
                            className="grid size-8 place-items-center rounded-full border border-gold/20 text-sage transition hover:border-gold/45 hover:text-ivory disabled:opacity-40"
                            aria-label={`Cancel removing ${person.name}`}
                          >
                            <X aria-hidden="true" className="size-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(person.id)}
                          disabled={removingId !== null}
                          aria-label={`Remove ${person.name}`}
                          title="Remove"
                          className="grid size-8 shrink-0 place-items-center rounded-full border border-crimson/25 bg-forest-900/40 text-[#f3b4b4] transition hover:border-crimson/55 hover:bg-crimson/15 hover:text-ivory disabled:pointer-events-none disabled:opacity-40"
                        >
                          <X aria-hidden="true" className="size-4" />
                        </button>
                      )
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <p className="mt-4 flex items-start gap-2 text-[0.76rem] leading-5 text-sage/70">
          <LockKeyhole aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-gold/65" />
          Your own Christmas Friend stays private too — you’ll open your gift the same way as
          everyone else.
        </p>
      </div>
    </>
  );
}
