import { Clock3, Gift } from "lucide-react";
import { GiftIllustration } from "@/components/christmas/GiftIllustration";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { PublicRoom } from "@/lib/types";

interface RoomStatusProps {
  room: PublicRoom;
  onOpenGift: () => void;
}

export function RoomStatus({ room, onOpenGift }: RoomStatusProps) {
  if (room.drawFinalised) {
    return (
      <Card tone="highlight" className="overflow-hidden p-6 text-center sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(214,184,120,0.17),transparent_48%),radial-gradient(ellipse_at_100%_100%,rgba(184,50,50,0.15),transparent_45%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-gold/80 to-transparent"
        />

        <div className="relative">
          <span
            aria-hidden="true"
            className="absolute right-3 top-2 size-1.5 rounded-full bg-gold shadow-[0_0_10px_rgba(214,184,120,0.9)]"
          />

          <div className="relative mx-auto w-44 sm:w-52">
            <div
              aria-hidden="true"
              className="absolute inset-6 rounded-full bg-gold/20 blur-2xl"
            />
            <div className="ambient-float relative">
              <GiftIllustration className="w-full drop-shadow-[0_20px_24px_rgba(0,0,0,0.4)]" />
            </div>
          </div>

          <h2 className="mt-3 font-serif text-[2.1rem] font-medium leading-[1.03] tracking-[-0.012em] text-ivory sm:text-[2.45rem]">
            Your gift is ready.
          </h2>

          <Button
            size="lg"
            variant="gold"
            fullWidth
            onClick={onOpenGift}
            className="mt-5"
          >
            <Gift aria-hidden="true" className="size-[1.1rem]" />
            Open Gift
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden p-7 text-center sm:p-9">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-gold/[0.07] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-gold/45 to-transparent"
      />

      <div className="relative">
        <span className="mx-auto grid size-12 place-items-center rounded-full border border-gold/25 bg-forest-950/45 text-gold">
          <Clock3 aria-hidden="true" className="size-5" strokeWidth={1.5} />
        </span>
        <p className="mx-auto mt-5 max-w-md font-serif text-[1.55rem] font-medium leading-[1.18] text-ivory sm:text-[1.8rem]">
          Waiting for everyone to join. Check back once the draw is done.
        </p>
      </div>
    </Card>
  );
}
