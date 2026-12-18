import type { Metadata } from "next";
import { RoomView } from "@/components/participant/RoomView";

export const metadata: Metadata = {
  title: "Your Page",
  description: "Open your Christmas Friend gift.",
};

export default function RoomPage() {
  return <RoomView />;
}
