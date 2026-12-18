import type { Metadata } from "next";
import { LandingExperience } from "@/components/landing/LandingExperience";

export const metadata: Metadata = {
  title: { absolute: "Aliyan maar and Aliyathikal · Christmas Friend 2026" },
  description: "Type your name to join Aliyan maar and Aliyathikal — Christmas Friend 2026.",
};

export default function HomePage() {
  return <LandingExperience />;
}
