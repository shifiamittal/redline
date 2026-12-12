import type { Metadata } from "next";
import { LastUpdated } from "../updated.tsx";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What Redline does with your contract: what stays in your browser, what is sent to an AI provider, what is stored in your account and how to delete it.",
};

/** Every statement here describes what the code does. Change one and the other has to change too. */
export default function PrivacyPage() {
  return (
    <>
      <h1 className="screen-title">Privacy policy</h1>
      <LastUpdated />
      <p>Redline reads your contract file in your browser and sends the text to an AI provider for analysis. It stores the text only if you press &ldquo;Save to library&rdquo;.</p>

      <h2>When you check a contract</h2>
      <p>Your browser opens the file and takes out the text. The file itself is never uploaded.</p>
      <p>When you press &ldquo;Check this contract&rdquo;, your browser sends the text to Redline&apos;s server, which passes it to the AI provider with your red lines. If you ask a question about the contract, the text is sent again with your question. Redline&apos;s server doesn&apos;t store the text, your questions or the answers, and Redline doesn&apos;t write them to its logs.</p>
      <p>The text is sent as it is, so any names, addresses or prices in your contract are sent too. Redline doesn&apos;t add your email address or the name of your file.</p>
      <p>Some contracts say you must keep their terms private. If yours does, sending the text to an AI provider may break that promise, so check first.</p>

      <h2>Who the AI provider is</h2>
      <p>Redline sends the text to OpenRouter, a service that passes requests on to AI models. OpenRouter passes it to Fireworks AI, the company that runs the model Redline uses.</p>
      <p>Their own policies cover what they do with it: <a href="https://openrouter.ai/privacy">OpenRouter&apos;s privacy policy</a> and <a href="https://fireworks.ai/privacy-policy">Fireworks AI&apos;s privacy policy</a>. Once the text has been sent, Redline can&apos;t take it back or delete it for you.</p>

      <h2>What Redline stores</h2>
      <p>Redline&apos;s accounts and database are run on a service called Supabase. It holds:</p>
      <ul>
        <li>Your email address and a scrambled version of your password. Your browser sends the password straight to Supabase, so it never passes through Redline&apos;s server.</li>
        <li>Your red lines. Redline adds a ready-made list to your account the first time it needs one, then stores the changes you make.</li>
        <li>Any contract you save to your library. That includes its text, the name you give it, the date, your answer about whether it&apos;s a freelance agreement, the result, the red lines it was checked against and any notes about how the file was read.</li>
      </ul>
      <p>Your questions and their answers are never stored, even when you save the contract. A result you don&apos;t save stays in the open tab, and you lose it when you close or reload that tab.</p>

      <h2>Who can see what you save</h2>
      <p>Each red line and saved contract belongs to one account. The database is set up to refuse requests for them from any other account.</p>
      <p>The people who run Redline have access to the database, so they could read what you&apos;ve saved.</p>

      <h2>Deleting what you saved</h2>
      <p>You can remove a red line or delete a saved contract whenever you like, and it&apos;s deleted from the database. Backups of the database may still hold a copy for a while.</p>
      <p>Redline has no button for deleting your account.</p>

      <h2>What&apos;s kept in your browser</h2>
      <p>While you&apos;re signed in, your browser keeps a sign-in token and your account details, including your email address, in its local storage. That&apos;s space a website can use on your device. Signing out removes them from that browser.</p>
      <p>Redline sets no cookies and uses no analytics, ads or trackers. Its fonts and scripts come from its own site.</p>

      <h2>Emails</h2>
      <p>You get an email to confirm your address when you sign up, and another if you ask to reset your password. Supabase handles both. Redline doesn&apos;t send any other emails.</p>

      <h2>Website logs</h2>
      <p>Vercel hosts Redline&apos;s website. When you visit, it receives technical details such as your IP address, the page you asked for and the time. Supabase receives similar details when you sign in or use your account. Either company may keep these in its logs. You can read <a href="https://vercel.com/legal/privacy-notice">Vercel&apos;s privacy notice</a> and <a href="https://supabase.com/privacy">Supabase&apos;s privacy policy</a>.</p>
    </>
  );
}
