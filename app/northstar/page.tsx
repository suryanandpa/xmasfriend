import type { Metadata } from "next";
import { OrganizerDashboard } from "@/components/organizer/OrganizerDashboard";

export const metadata: Metadata = {
  title: "Northstar",
  robots: { index: false, follow: false },
};

export default function NorthstarPage() {
  return <OrganizerDashboard />;
}
