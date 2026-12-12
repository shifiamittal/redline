import { redirect } from "next/navigation";

/** Account is the only screen so far. The first real screen takes this address. */
export default function AppHome() {
  redirect("/app/account");
}
