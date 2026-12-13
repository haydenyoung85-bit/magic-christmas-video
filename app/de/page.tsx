import { redirect } from "next/navigation";

/** The German site is a single ad funnel for now: /de lands on the configurator. */
export default function HomeDe() {
  redirect("/de/start");
}
