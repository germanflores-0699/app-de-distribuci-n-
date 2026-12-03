import { redirect } from "next/navigation";
import { currentUser } from "./session";

export async function requireUser() {
  const user = await currentUser();
  if (!user) redirect("/entrar");
  return user;
}

export async function requireBrand() {
  const user = await requireUser();
  if (user.organization.kind !== "BRAND") redirect("/panel");
  return user;
}
