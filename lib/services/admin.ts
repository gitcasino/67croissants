import { requireAdmin } from "@/lib/auth";

export async function getAdminOrNull() {
  return requireAdmin();
}
