import type { Metadata } from "next";
import { RedLinesScreen } from "./red-lines-screen.tsx";

export const metadata: Metadata = { title: "My red lines" };

export default function RedLinesPage() {
  return <RedLinesScreen />;
}
