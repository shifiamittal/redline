import type { Metadata } from "next";
import { NewCheck } from "./new-check.tsx";

export const metadata: Metadata = { title: "New check" };

export default function NewCheckPage() {
  return <NewCheck />;
}
