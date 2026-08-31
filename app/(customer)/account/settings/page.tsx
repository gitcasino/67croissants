import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { SettingsForm } from "@/components/account/settings-form";

export const metadata = { title: "Account Settings" };

export default async function SettingsPage() {
  const user = await requireAuth();
  if (!user) redirect("/login");

  return <SettingsForm initialName={user.name} initialPhone={user.phone ?? ""} />;
}
