import { redirect } from "next/navigation";
import { Store, Wallet, Truck, ShieldCheck } from "lucide-react";
import { requireAdmin, getCurrentUser } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Settings | Admin" };

export default async function AdminSettingsPage() {
  await requireAdmin();
  const admin = await getCurrentUser();

  const sections = [
    {
      icon: Store,
      title: "Store Profile",
      desc: "Storefront identity and business details.",
      fields: [
        { label: "Store name", value: "67Croissants" },
        { label: "Domain", value: "67croissants.example.com" },
        { label: "Mode", value: "Demo" },
      ],
    },
    {
      icon: Wallet,
      title: "Payments",
      desc: "Configure payment providers and modes.",
      fields: [
        { label: "UPI", value: "Enabled" },
        { label: "Cards", value: "Enabled" },
        { label: "Cash on Delivery", value: "Enabled" },
      ],
    },
    {
      icon: Truck,
      title: "Delivery",
      desc: "Delivery defaults and free-shipping rules.",
      fields: [
        { label: "Free delivery threshold", value: "₹499" },
        { label: "Standard delivery fee", value: "₹49" },
        { label: "Delivery window", value: "30–90 minutes" },
      ],
    },
    {
      icon: ShieldCheck,
      title: "Security",
      desc: "Authentication and admin access.",
      fields: [
        { label: "Session mechanism", value: "HTTP-only cookies (JWT)" },
        { label: "Logged in as", value: admin?.email ?? "—" },
      ],
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">Store configuration overview</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {sections.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.title}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Icon className="h-5 w-5 text-primary" />
                  {s.title}
                </CardTitle>
                <CardDescription>{s.desc}</CardDescription>
              </CardHeader>
              <CardContent>
                <dl className="space-y-2.5 text-sm">
                  {s.fields.map((f) => (
                    <div key={f.label} className="flex items-center justify-between gap-4">
                      <dt className="text-muted-foreground">{f.label}</dt>
                      <dd>
                        <Badge variant="secondary" className="font-normal">{f.value}</Badge>
                      </dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
