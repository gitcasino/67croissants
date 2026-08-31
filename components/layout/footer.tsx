import Link from "next/link";
import {
  Facebook,
  Instagram,
  Twitter,
  Youtube,
  Mail,
  Phone,
  MapPin,
  ShieldCheck,
  Truck,
  Leaf,
  RefreshCcw,
  CreditCard,
} from "lucide-react";
import { Logo } from "@/components/layout/logo";

const shopLinks = [
  { href: "/shop", label: "All Products" },
  { href: "/category/fruits", label: "Fruits" },
  { href: "/category/vegetables", label: "Vegetables" },
  { href: "/category/dairy", label: "Dairy & Eggs" },
  { href: "/category/bakery", label: "Bakery" },
  { href: "/category/meat-seafood", label: "Meat & Seafood" },
  { href: "/categories", label: "All Categories" },
];

const companyLinks = [
  { href: "/about", label: "About Us" },
  { href: "/contact", label: "Contact" },
  { href: "/orders", label: "Track Order" },
  { href: "/wishlist", label: "Wishlist" },
];

const helpLinks = [
  { href: "/cart", label: "Your Cart" },
  { href: "/login", label: "Login" },
  { href: "/register", label: "Register" },
  { href: "/account", label: "My Account" },
];

export function Footer() {
  return (
    <footer className="mt-16 border-t bg-fresh-dark text-white">
      <div className="container grid grid-cols-1 gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo className="[&_span]:!text-white [&_span[class*=primary]]:!text-green-400" showTagline={false} />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/70">
            Fresh groceries, delivered simply. Everything you need for your everyday
            kitchen, delivered fresh to your doorstep.
          </p>
          <div className="mt-5 flex gap-2">
            {[Facebook, Instagram, Twitter, Youtube].map((Icon, i) => (
              <a
                key={i}
                href="#"
                aria-label="Social link"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 transition-colors hover:bg-primary"
              >
                <Icon className="h-4 w-4" />
              </a>
            ))}
          </div>
        </div>

        <div>
          <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-white/90">
            Shop
          </h3>
          <ul className="mt-4 space-y-2.5">
            {shopLinks.map((l) => (
              <li key={l.href + l.label}>
                <Link href={l.href} className="text-sm text-white/70 transition-colors hover:text-white">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-white/90">
            Company
          </h3>
          <ul className="mt-4 space-y-2.5">
            {companyLinks.map((l) => (
              <li key={l.href + l.label}>
                <Link href={l.href} className="text-sm text-white/70 transition-colors hover:text-white">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-white/90">
            Contact
          </h3>
          <ul className="mt-4 space-y-3 text-sm text-white/70">
            <li className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-green-400" />
              1800-123-4567
            </li>
            <li className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-green-400" />
              support@freshmart.com
            </li>
            <li className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-green-400" />
              <span>FreshMart HQ, Indiranagar, Bengaluru, Karnataka 560038</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container flex flex-wrap items-center justify-center gap-x-8 gap-y-3 py-5 sm:justify-between">
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-white/60">
            <span className="flex items-center gap-1.5">
              <Truck className="h-4 w-4 text-green-400" /> Same-day delivery
            </span>
            <span className="flex items-center gap-1.5">
              <Leaf className="h-4 w-4 text-green-400" /> Freshness guaranteed
            </span>
            <span className="flex items-center gap-1.5">
              <RefreshCcw className="h-4 w-4 text-green-400" /> Easy returns
            </span>
            <span className="flex items-center gap-1.5">
              <CreditCard className="h-4 w-4 text-green-400" /> Secure checkout
            </span>
          </div>
          <p className="text-xs text-white/50">
            © {new Date().getFullYear()} FreshMart. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
