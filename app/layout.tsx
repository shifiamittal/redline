import type { Metadata } from "next";
import type { ReactNode } from "react";
import { readAccountMode } from "../lib/account-mode.ts";
import { AccountProvider } from "./components/account-provider.tsx";
import "./styles/tokens.css";
import "./styles/base.css";

export const metadata: Metadata = {
  title: { default: "Redline", template: "%s | Redline" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <AccountProvider mode={readAccountMode(process.env)}>{children}</AccountProvider>
      </body>
    </html>
  );
}
