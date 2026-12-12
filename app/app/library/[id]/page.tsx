import type { Metadata } from "next";
import { SavedDocumentScreen } from "./saved-document-screen.tsx";

export const metadata: Metadata = { title: "Saved document" };

export default async function SavedDocumentPage({ params }: PageProps<"/app/library/[id]">) {
  const { id } = await params;
  return <SavedDocumentScreen id={id} />;
}
