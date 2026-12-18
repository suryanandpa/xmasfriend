"use client";

import {
  AlertCircle,
  ArrowRight,
  CalendarCheck,
  Check,
  Gift,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { participantNameKey } from "@/lib/group";
import { organizerService } from "@/lib/services/organizer-service";
import {
  getServiceError,
  getServiceErrorMessage,
  MIN_DRAW_PARTICIPANTS,
  type OrganizerRoom,
  type ParticipantIdentity,
} from "@/lib/types";

interface DrawControlsProps {
  room: OrganizerRoom;
  me: ParticipantIdentity | null;
  onRoomUpdated: (room: OrganizerRoom) => void;
}

interface DrawErrorState {
  message: string;
  reasons: string[];
}

function formatFinalisedAt(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(date);
}

function StepIcon({ state }: { state: "done" | "pending" | "warning" }) {
  const base = "grid size-6 shrink-0 place-items-center rounded-full border";
  if (state === "done") {
    return (
      <span aria-hidden="true" className={`${base} border-gold/35 bg-gold/15 text-gold-bright`}>
        <Check className="size-3.5" />
      </span>
    );
  }
  if (state === "warning") {
    return (
      <span
        aria-hidden="true"
        className={`${base} border-crimson/45 bg-crimson/15 text-[#f3b4b4]`}
      >
        <AlertCircle className="size-3.5" />
      </span>
    );
  }
  return (
    <span aria-hidden="true" className={`${base} border-gold/20 bg-forest-950/40 text-sage`}>
      <span className="size-1.5 rounded-full bg-current" />
    </span>
  );
}

export function DrawControls({ room, me, onRoomUpdated }: DrawControlsProps) {
  const { toast } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [drawError, setDrawError] = useState<DrawErrorState | null>(null);

  const isFinalised = room.status === "finalised";
  const isClosed = room.status === "closed";
  const isOpen = room.status === "open";
  const feasible = room.validation.feasible;
  const enoughPeople = room.participants.length >= MIN_DRAW_PARTICIPANTS;
  const canDraw = isClosed && feasible && enoughPeople;
  const fixedCount = room.constraints.filter((rule) => rule.kind === "fixed").length;
  const forbiddenCount = room.constraints.length - fixedCount;
  const seated =
    me !== null &&
    room.participants.some(
      (person) => participantNameKey(person.name) === participantNameKey(me.name),
    );
  const finalisedLabel = formatFinalisedAt(room.finalisedAt);

  const openModal = () => {
    if (!canDraw) return;
    setDrawError(null);
    setModalOpen(true);
  };

  const closeModal = () => {
    if (drawing) return;
    setModalOpen(false);
    setDrawError(null);
  };

  const refreshRoom = async () => {
    try {
      const fresh = await organizerService.getOrganizerRoom();
      if (fresh) onRoomUpdated(fresh);
    } catch {
      // The next manual retry or reload will re-read the room.
    }
  };

  const handleConfirmDraw = async () => {
    if (drawing || !canDraw) return;
    setDrawing(true);
    setDrawError(null);

    try {
      await organizerService.startDraw();
      await refreshRoom();
      setModalOpen(false);
      toast({
        title: "The draw is complete",
        description:
          "Everyone can now open their own gift privately. The assignment list stays sealed, even from you.",
        duration: 6000,
      });
    } catch (error) {
      const serviceError = getServiceError(error);
      setDrawError({
        message: getServiceErrorMessage(error),
        reasons:
          serviceError?.code === "INFEASIBLE" && serviceError.details
            ? serviceError.details
            : [],
      });
      if (
        serviceError?.code === "ALREADY_FINALISED" ||
        serviceError?.code === "ROOM_FINALISED" ||
        serviceError?.code === "ROOM_NOT_CLOSED"
      ) {
        await refreshRoom();
      }
    } finally {
      setDrawing(false);
    }
  };

  if (isFinalised) {
    return (
      <Card tone="highlight" className="relative overflow-hidden p-5 sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(214,184,120,0.17),transparent_50%),radial-gradient(ellipse_at_100%_100%,rgba(184,50,50,0.13),transparent_46%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-gold/80 to-transparent"
        />
        <div className="relative">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="eyebrow">The draw</p>
              <h2 className="mt-2 font-serif text-[1.95rem] font-medium leading-[1.05] sm:text-[2.2rem]">
                The draw is{" "}
                <span className="italic text-gold-bright">complete.</span>
              </h2>
            </div>
            <span className="mt-1 grid size-11 shrink-0 place-items-center rounded-full border border-gold/35 bg-gold/12 text-gold-bright">
              <Check aria-hidden="true" className="size-5" />
            </span>
          </div>

          <p className="mt-3 max-w-lg text-[0.9rem] leading-6 text-sage">
            Every rule was honoured and each friend now has one private name to discover.
            The guest list, the rules, and the result are locked for good.
          </p>

          {finalisedLabel ? (
            <div className="mt-5 inline-flex items-center gap-2.5 rounded-2xl border border-gold/20 bg-forest-950/45 px-4 py-3 text-[0.8rem] text-ivory/90">
              <CalendarCheck aria-hidden="true" className="size-4 shrink-0 text-gold" />
              <span>
                Completed on <span className="font-medium text-ivory">{finalisedLabel}</span>
              </span>
            </div>
          ) : null}

          <div className="fine-rule my-6" />

          {seated ? (
            <div>
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
                  <Gift aria-hidden="true" className="size-[1.1rem]" />
                </span>
                <div>
                  <h3 className="font-serif text-[1.4rem] font-medium leading-tight text-ivory">
                    Your own gift is waiting too.
                  </h3>
                  <p className="mt-1.5 text-[0.84rem] leading-6 text-sage">
                    You joined as a participant, so open your page to see your Christmas
                    Friend. No one else’s name is shown here.
                  </p>
                </div>
              </div>
              <ButtonLink
                href="/room"
                variant="gold"
                size="lg"
                fullWidth
                className="group mt-5"
              >
                <Gift aria-hidden="true" className="size-[1.1rem]" />
                Open Your Gift
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 transition-transform duration-300 group-hover:translate-x-1"
                />
              </ButtonLink>
            </div>
          ) : (
            <div>
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full border border-gold/20 bg-forest-950/45 text-gold/75">
                  <Users aria-hidden="true" className="size-[1.05rem]" />
                </span>
                <div>
                  <h3 className="font-serif text-[1.4rem] font-medium leading-tight text-ivory">
                    You haven’t joined on this device.
                  </h3>
                  <p className="mt-1.5 text-[0.84rem] leading-6 text-sage">
                    Only people who joined before the draw can open a gift.
                  </p>
                </div>
              </div>
              <ButtonLink
                href="/"
                variant="outline"
                size="lg"
                fullWidth
                className="group mt-5"
              >
                Go to Home
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 transition-transform duration-300 group-hover:translate-x-1"
                />
              </ButtonLink>
            </div>
          )}

          <p className="mt-5 flex items-start gap-2 text-[0.76rem] leading-5 text-sage/70">
            <LockKeyhole aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-gold/65" />
            The complete assignment list stays sealed — even from the organiser. Each
            participant can only ever reveal their own Christmas Friend.
          </p>
        </div>
      </Card>
    );
  }

  return (
    <>
      <Card className="relative overflow-hidden p-5 sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 size-52 rounded-full bg-gold/[0.08] blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-gold/45 to-transparent"
        />
        <div className="relative">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="eyebrow">The draw</p>
              <h2 className="mt-2 font-serif text-[1.95rem] font-medium leading-[1.05] sm:text-[2.2rem]">
                One tap. Every secret{" "}
                <span className="italic text-gold-bright">kept.</span>
              </h2>
            </div>
            <span className="mt-1 grid size-11 shrink-0 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
              <Sparkles aria-hidden="true" className="size-[1.1rem]" />
            </span>
          </div>
          <p className="mt-2.5 max-w-lg text-[0.9rem] leading-6 text-sage">
            When everyone has joined and the rules are ready, start the draw once. Each
            person will then open their own gift privately.
          </p>

          <ul className="mt-5 space-y-3 rounded-2xl border border-gold/12 bg-forest-950/35 p-4">
            <li className="flex items-start gap-3">
              <StepIcon state={isClosed ? "done" : "pending"} />
              <div>
                <p className="text-[0.84rem] font-medium leading-5 text-ivory">
                  Joining closed
                </p>
                <p className="mt-0.5 text-[0.78rem] leading-5 text-sage">
                  {isClosed
                    ? "The list is locked and ready."
                    : "Set joining to Closed above so the list can’t change during the draw."}
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <StepIcon
                state={!isClosed ? "pending" : feasible && enoughPeople ? "done" : "warning"}
              />
              <div>
                <p className="text-[0.84rem] font-medium leading-5 text-ivory">
                  Rules checked
                </p>
                <p className="mt-0.5 text-[0.78rem] leading-5 text-sage">
                  {!isClosed
                    ? "Rules unlock once joining is closed."
                    : !enoughPeople
                      ? "At least two people are needed for the draw."
                      : feasible
                        ? room.constraints.length === 0
                          ? "No extra rules — a simple random draw is ready."
                          : "Every fixed and blocked rule can be satisfied together."
                        : "A few rules conflict. Adjust them above to unlock the draw."}
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <StepIcon state="pending" />
              <div>
                <p className="text-[0.84rem] font-medium leading-5 text-ivory">
                  Start the draw
                </p>
                <p className="mt-0.5 text-[0.78rem] leading-5 text-sage">
                  This happens once, and the result can’t be reshuffled.
                </p>
              </div>
            </li>
          </ul>

          <div className="mt-5">
            {isOpen ? (
              <>
                <Button variant="subtle" size="lg" fullWidth disabled>
                  <LockKeyhole aria-hidden="true" className="size-4" />
                  Start Draw
                </Button>
                <p className="mt-3 flex items-start gap-2 text-[0.78rem] leading-5 text-sage">
                  <LockKeyhole aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-gold/65" />
                  Set joining to Closed above to unlock the rules and the draw.
                </p>
              </>
            ) : !enoughPeople ? (
              <>
                <Button variant="subtle" size="lg" fullWidth disabled>
                  <LockKeyhole aria-hidden="true" className="size-4" />
                  Start Draw
                </Button>
                <p className="mt-3 flex items-start gap-2 text-[0.78rem] leading-5 text-sage">
                  <AlertCircle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-gold/65" />
                  Open joining and add at least one more person before starting the draw.
                </p>
              </>
            ) : feasible ? (
              <>
                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  onClick={openModal}
                  className="group"
                >
                  <Gift aria-hidden="true" className="size-[1.1rem]" />
                  Start Draw
                  <ArrowRight
                    aria-hidden="true"
                    className="size-4 transition-transform duration-300 group-hover:translate-x-1"
                  />
                </Button>
                <p className="mt-3 flex items-start gap-2 text-[0.78rem] leading-5 text-sage">
                  <LockKeyhole aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-gold/65" />
                  You’ll confirm once more before anything is drawn. After that, the list,
                  rules, and result lock for good.
                </p>
              </>
            ) : (
              <>
                <Button variant="subtle" size="lg" fullWidth disabled>
                  <LockKeyhole aria-hidden="true" className="size-4" />
                  Start Draw
                </Button>
                <p
                  role="status"
                  className="mt-3 flex items-start gap-2 text-[0.78rem] leading-5 text-[#f3b4b4]"
                >
                  <AlertCircle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                  Fix the rule conflicts above before starting the draw.
                </p>
              </>
            )}
          </div>

          <div className="mt-5 flex items-start gap-3 rounded-2xl border border-gold/12 bg-forest-950/35 px-4 py-3.5">
            <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-gold/75" />
            <p className="text-[0.78rem] leading-5 text-sage">
              Even as organiser, you’ll never see the complete assignment list. You’ll
              discover your own Christmas Friend the same way as everyone else — by
              opening your own gift.
            </p>
          </div>
        </div>
      </Card>

      <Modal
        open={modalOpen}
        onClose={closeModal}
        title="Start the draw?"
        description="This can only be done once and can’t be undone."
        dismissible={!drawing}
        size="sm"
        footer={
          drawError && drawError.reasons.length > 0 ? (
            <Button variant="outline" size="md" onClick={closeModal}>
              Close & Review Rules
            </Button>
          ) : (
            <>
              <Button variant="ghost" size="md" onClick={closeModal} disabled={drawing}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={() => void handleConfirmDraw()}
                loading={drawing}
                loadingLabel="Starting the draw…"
              >
                <Gift aria-hidden="true" className="size-4" />
                Yes, Start the Draw
              </Button>
            </>
          )
        }
      >
        {drawError ? (
          <div
            role="alert"
            className="rounded-2xl border border-crimson/40 bg-crimson/10 px-4 py-4"
          >
            <div className="flex items-start gap-3">
              <AlertCircle
                aria-hidden="true"
                className="mt-0.5 size-[1.15rem] shrink-0 text-[#f3b4b4]"
              />
              <div className="min-w-0">
                <p className="text-[0.88rem] font-medium leading-5 text-ivory">
                  {drawError.reasons.length > 0
                    ? "The draw can’t happen with these rules yet."
                    : "The draw couldn’t be started."}
                </p>
                <p className="mt-1 text-[0.82rem] leading-5 text-sage">{drawError.message}</p>
                {drawError.reasons.length > 0 ? (
                  <ul className="mt-3 space-y-1.5">
                    {drawError.reasons.map((reason) => (
                      <li
                        key={reason}
                        className="flex items-start gap-2 text-[0.8rem] leading-5 text-[#f3b4b4]"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-2 size-1 shrink-0 rounded-full bg-current"
                        />
                        <span>{reason}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl border border-gold/15 bg-forest-950/45 px-3.5 py-3">
                <p className="text-[0.6rem] font-semibold uppercase tracking-[0.16em] text-sage/70">
                  Friends included
                </p>
                <p className="mt-1 font-serif text-[1.8rem] font-medium leading-none text-gold-bright">
                  {room.participants.length}
                </p>
              </div>
              <div className="rounded-2xl border border-gold/15 bg-forest-950/45 px-3.5 py-3">
                <p className="text-[0.6rem] font-semibold uppercase tracking-[0.16em] text-sage/70">
                  Rules honoured
                </p>
                <p className="mt-1 font-serif text-[1.8rem] font-medium leading-none text-gold-bright">
                  {room.constraints.length}
                </p>
                {room.constraints.length > 0 ? (
                  <p className="mt-1 text-[0.68rem] leading-4 text-sage/70">
                    {fixedCount} fixed · {forbiddenCount} forbidden
                  </p>
                ) : (
                  <p className="mt-1 text-[0.68rem] leading-4 text-sage/70">No extra rules</p>
                )}
              </div>
            </div>

            <ul className="mt-4 space-y-2.5">
              <li className="flex items-start gap-2.5 text-[0.84rem] leading-5 text-sage">
                <LockKeyhole
                  aria-hidden="true"
                  className="mt-0.5 size-3.5 shrink-0 text-gold/75"
                />
                The draw can only be started once and can’t be repeated or reshuffled.
              </li>
              <li className="flex items-start gap-2.5 text-[0.84rem] leading-5 text-sage">
                <LockKeyhole
                  aria-hidden="true"
                  className="mt-0.5 size-3.5 shrink-0 text-gold/75"
                />
                Joining and rules lock immediately afterwards.
              </li>
              <li className="flex items-start gap-2.5 text-[0.84rem] leading-5 text-sage">
                <ShieldCheck
                  aria-hidden="true"
                  className="mt-0.5 size-3.5 shrink-0 text-gold/75"
                />
                The assignment list is never shown to you. Everyone reveals only their own
                Christmas Friend.
              </li>
            </ul>

            <p className="mt-4 text-[0.8rem] leading-5 text-sage/75">
              Every rule is checked once more before the draw is saved. Ready?
            </p>
          </>
        )}
      </Modal>
    </>
  );
}
