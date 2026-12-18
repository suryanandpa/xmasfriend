import type { PublicParticipant } from "@/lib/types";
import { cn } from "@/lib/utils/cn";
import { initialsFor } from "@/lib/utils/names";

interface ParticipantCardProps {
  participant: PublicParticipant;
  index?: number;
}

export function ParticipantCard({ participant, index = 0 }: ParticipantCardProps) {
  const { name, isYou } = participant;
  const initials = initialsFor(name);

  return (
    <article
      className={cn(
        "group flex h-full items-center gap-3 rounded-2xl border px-3.5 py-3 transition duration-300",
        isYou
          ? "border-gold/35 bg-gold/[0.075] shadow-[inset_0_1px_0_rgba(245,235,215,0.06)]"
          : "border-gold/10 bg-forest-950/35 hover:border-gold/22 hover:bg-forest-950/50",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-full border font-serif text-[0.92rem] font-semibold tracking-[0.02em]",
          index % 3 === 0 && "border-gold/25 bg-gold/10 text-gold-bright",
          index % 3 === 1 && "border-ivory/15 bg-ivory/[0.07] text-ivory",
          index % 3 === 2 && "border-gold/20 bg-forest-700/80 text-gold",
        )}
      >
        {initials}
      </span>

      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.9rem] font-medium leading-5 text-ivory">
          <span className="min-w-0 break-words [overflow-wrap:anywhere]">{name}</span>
        </p>
        {isYou ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center rounded-full bg-gold/15 px-2 py-0.5 text-[0.57rem] font-semibold uppercase tracking-[0.15em] text-gold-bright">
              You
            </span>
          </div>
        ) : null}
      </div>
    </article>
  );
}
