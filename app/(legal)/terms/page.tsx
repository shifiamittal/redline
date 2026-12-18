import type { Metadata } from "next";
import Link from "next/link";
import { LastUpdated } from "../updated.tsx";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "Redline is free and doesn't give legal advice. What it can get wrong, what to check yourself, and which contracts you can use it with.",
};

export default function TermsPage() {
  return (
    <>
      <h1 className="screen-title">Terms of use</h1>
      <LastUpdated />
      <p>Redline is a free tool that looks for clauses in a contract that could cost you money, work or future income. These are the terms for using it.</p>

      <h2>Redline doesn&apos;t give legal advice</h2>
      <p>Redline isn&apos;t a lawyer and doesn&apos;t replace one. It won&apos;t tell you whether to sign, and that decision is yours. If you&apos;re unsure about a contract, ask a lawyer before you sign it.</p>

      <h2>What Redline can get wrong</h2>
      <p>When Redline tells you what your contract says, it shows you the sentence it&apos;s relying on. It checks that the sentence is in your contract&apos;s text, but it can&apos;t check that it understood the sentence correctly. Read the sentence yourself before you rely on what Redline says about it.</p>
      <p>An AI model reads the contract, and it makes mistakes. In testing, Redline sometimes:</p>
      <ul>
        <li>missed a risky clause without any sign that it had</li>
        <li>misread a sentence</li>
        <li>ranked a mild clause as High</li>
        <li>answered a question the contract doesn&apos;t answer</li>
      </ul>
      <p>If Redline says it found no serious risks in what it checked, the contract could still have one that it missed. Redline also can&apos;t flag something the contract leaves out, such as a missing payment date.</p>

      <h2>Suggested wording</h2>
      <p>The wording Redline suggests for a clause is there for you to consider. It may not suit your job, and it could leave you worse off than the original. Read it closely and change what you need to before you send it to a client.</p>

      <h2>Which contracts it&apos;s for</h2>
      <p>Redline is tuned for freelance agreements written in English. You can check other kinds of contract, but it isn&apos;t tuned for them.</p>
      <p>You must be allowed to use a contract with Redline. Its text is sent to an AI provider, and some contracts say their terms must stay private. Checking that is up to you. The <Link href="/privacy">privacy policy</Link> says who the text goes to.</p>

      <h2>Cost and changes</h2>
      <p>Redline is free. It may change or stop working at any time, so keep your own copy of your contracts and of any results you need.</p>
      <p>These terms may change too. The date at the top is when they last did.</p>
    </>
  );
}
