import Link from "next/link";
import {
  Leaf,
  Truck,
  ShieldCheck,
  Headphones,
  Heart,
  Store,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata = { title: "About 67Croissants" };

const VALUES = [
  {
    icon: Leaf,
    title: "Farm Fresh Guarantee",
    desc: "We source directly from local farms and trusted producers, so you get the freshest produce every single time.",
  },
  {
    icon: Truck,
    title: "Rapid Delivery",
    desc: "Get your groceries at your doorstep in as fast as 30 minutes, with careful cold-chain handling.",
  },
  {
    icon: ShieldCheck,
    title: "Quality Checked",
    desc: "Every item is quality-checked and hand-picked. If it's not up to the mark, we replace it for free.",
  },
  {
    icon: Headphones,
    title: "24/7 Support",
    desc: "Our friendly support team is always ready to help with orders, refunds, or anything else.",
  },
];

export default function AboutPage() {
  return (
    <div className="container py-10">
      {/* Hero */}
      <section className="rounded-3xl bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-8 md:p-12">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <Store className="h-3.5 w-3.5" />
            Our Story
          </span>
          <h1 className="mt-4 font-display text-3xl font-bold tracking-tight md:text-5xl">
            Fresh groceries, delivered with love.
          </h1>
          <p className="mt-4 text-muted-foreground md:text-lg">
            67Croissants started with a simple idea: grocery shopping should be fast, easy,
            and always fresh. Today we serve thousands of happy customers with
            farm-to-door delivery of daily essentials and gourmet finds.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/shop">Shop Fresh Now</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/categories">Browse Categories</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="mt-14">
        <h2 className="text-center font-display text-2xl font-bold tracking-tight md:text-3xl">
          What makes us different
        </h2>
        <p className="mt-2 text-center text-muted-foreground">
          Four promises we never break
        </p>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {VALUES.map((v) => {
            const Icon = v.icon;
            return (
              <div key={v.title} className="rounded-2xl border bg-card p-6 shadow-sm">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-6 w-6" />
                </span>
                <h3 className="mt-4 font-semibold">{v.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{v.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Mission */}
      <section className="mt-14 rounded-3xl border bg-card p-8 md:p-12">
        <div className="grid items-center gap-8 md:grid-cols-2">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              Our Mission
            </span>
            <h2 className="mt-3 font-display text-2xl font-bold tracking-tight md:text-3xl">
              Make healthy eating effortless for every household
            </h2>
            <p className="mt-4 text-muted-foreground">
              We believe fresh food shouldn&apos;t be a chore. By combining transparent
              sourcing, smart logistics, and a delightful shopping experience, we make
              it easy for families to eat better every day.
            </p>
            <div className="mt-6 flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-500 text-white">
                <Heart className="h-6 w-6" />
              </div>
              <div>
                <p className="font-semibold">Made with care</p>
                <p className="text-sm text-muted-foreground">Backed by a passionate team</p>
              </div>
            </div>
          </div>
          <div className="space-y-3">
            {[
              { label: "Customers served", value: "50K+" },
              { label: "Products available", value: "10,000+" },
              { label: "Cities covered", value: "25+" },
              { label: "Average delivery time", value: "30 min" },
            ].map((s) => (
              <div key={s.label} className="flex items-center justify-between rounded-xl border bg-muted/40 px-5 py-4">
                <span className="text-muted-foreground">{s.label}</span>
                <span className="font-display text-xl font-extrabold text-primary">{s.value}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
