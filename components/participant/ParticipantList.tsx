import { ParticipantCard } from "@/components/participant/ParticipantCard";
import type { PublicParticipant } from "@/lib/types";
import { cn } from "@/lib/utils/cn";

interface ParticipantListProps {
  participants: PublicParticipant[];
  className?: string;
}

/** Minimal joined list: `Joined (X)` followed by each name. */
export function ParticipantList({ participants, className }: ParticipantListProps) {
  return (
    <div className={cn(className)}>
      <h2 className="font-serif text-[1.6rem] font-medium leading-tight text-ivory sm:text-[1.8rem]">
        Joined ({participants.length})
      </h2>

      {participants.length === 0 ? (
        <p className="mt-3 text-[0.9rem] leading-6 text-sage">No one has joined yet.</p>
      ) : (
        <ul role="list" className="mt-4 grid gap-2 sm:grid-cols-2">
          {participants.map((participant, index) => (
            <li key={`${participant.name}-${participant.joinedAt}`} className="min-w-0">
              <ParticipantCard participant={participant} index={index} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
