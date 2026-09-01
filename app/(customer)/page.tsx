import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Truck,
  Leaf,
  RefreshCcw,
  CreditCard,
  ShoppingBasket,
  Flame,
  Star,
  Clock,
  ShieldCheck,
} from "lucide-react";
import { getProducts, getCategories, getOffers } from "@/lib/services/products";
import { ProductCard, ProductCardSkeleton } from "@/components/products/product-card";
import { SectionHeading } from "@/components/home/section-heading";
import { CategoryCard } from "@/components/home/category-card";
import { OfferCard } from "@/components/home/offer-card";
import { Button } from "@/components/ui/button";

export default async function HomePage() {
  const [popular, featured, categories, offers] = await Promise.all([
    getProducts({ isPopular: true, activeOnly: true, limit: 8 }),
    getProducts({ isFeatured: true, activeOnly: true, limit: 8 }),
    getCategories(true),
    getOffers(true),
  ]);

  return (
    <div>
      <Hero />

      <section className="border-b">
        <div className="container">
          <div className="grid grid-cols-2 gap-3 py-6 sm:grid-cols-4 lg:grid-cols-5">
            {[
              { icon: Truck, title: "Same-day delivery", desc: "Order before 6 PM", color: "bg-emerald-50 text-emerald-700" },
              { icon: Leaf, title: "Farm fresh", desc: "Picked daily", color: "bg-green-50 text-green-700" },
              { icon: RefreshCcw, title: "Easy returns", desc: "No questions asked", color: "bg-sky-50 text-sky-700" },
              { icon: CreditCard, title: "Secure checkout", desc: "100% protected", color: "bg-indigo-50 text-indigo-700" },
              { icon: Clock, title: "24/7 support", desc: "We're here for you", color: "bg-amber-50 text-amber-700", hideOnMobile: true },
            ].map((f, idx) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className={`flex items-center gap-3 rounded-xl p-3 ${idx === 4 ? "hidden lg:flex" : ""}`}>
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${f.color}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{f.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{f.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="py-10 lg:py-14">
        <div className="container">
          <SectionHeading
            title="Shop by Category"
            subtitle="Everything you need, organised the way you shop"
            actionHref="/categories"
            actionLabel="View all"
          />
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {categories.slice(0, 12).map((cat) => (
              <CategoryCard key={cat.id} category={cat} />
            ))}
          </div>
        </div>
      </section>

      {offers.length > 0 && (
        <section className="py-2 lg:py-6">
          <div className="container">
            <SectionHeading
              title="Deals & Offers"
              subtitle="Great savings on your favourites"
            />
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {offers.map((offer) => (
                <OfferCard key={offer.id} offer={offer} />
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="py-10 lg:py-14">
        <div className="container">
          <SectionHeading
            title="Popular Right Now"
            subtitle="Bestsellers our customers love"
            actionHref="/shop"
            actionLabel="Shop all"
          />
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {popular.map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} />
            ))}
          </div>
        </div>
      </section>

      <FreshProduceBanner />

      <section className="py-10 lg:py-14">
        <div className="container">
          <SectionHeading
            title="Featured Products"
            subtitle="Hand-picked fresh finds"
            actionHref="/shop"
            actionLabel="Shop all"
          />
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {featured.map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} />
            ))}
          </div>
        </div>
      </section>

      <TrustSection />
    </div>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden bg-primary text-primary-foreground">
      <div className="pointer-events-none absolute -right-20 -top-20 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 left-1/3 h-80 w-80 rounded-full bg-amber-300/20 blur-3xl" />
      <div className="container relative grid items-center gap-8 py-12 lg:grid-cols-2 lg:py-20">
        <div className="fade-up">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
            <ShoppingBasket className="h-3.5 w-3.5" />
            Groceries delivered to your door
          </span>
          <h1 className="mt-5 font-display text-4xl font-extrabold leading-tight tracking-tight text-balance sm:text-5xl lg:text-6xl">
            Fresh groceries.
            <br />
            <span className="text-amber-300">Delivered simply.</span>
          </h1>
          <p className="mt-4 max-w-md text-base text-primary-foreground/90 sm:text-lg">
            Everything you need for your everyday kitchen, delivered fresh to your
            doorstep. Same-day delivery on thousands of products.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button
              asChild
              size="lg"
              className="bg-amber-400 text-amber-950 shadow-lg hover:bg-amber-300"
            >
              <Link href="/shop">
                Shop Now
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-white/40 bg-transparent text-primary-foreground hover:bg-white/10 hover:text-white"
            >
              <Link href="/categories">Browse Categories</Link>
            </Button>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <span className="flex items-center gap-1.5">
              <Star className="h-4 w-4 fill-amber-300 text-amber-300" />
              4.8/5 from 50,000+ customers
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4" />
              Freshness guaranteed
            </span>
          </div>
        </div>
        <div className="relative hidden lg:block">
          <HeroImageCollage />
        </div>
      </div>
    </section>
  );
}

function HeroImageCollage() {
  return (
    <div className="relative mx-auto h-[420px] w-full max-w-lg">
      <div className="absolute left-0 top-8 h-44 w-64 overflow-hidden rounded-2xl shadow-2xl ring-4 ring-white/20">
        <Image src="https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=70" alt="Fresh produce" fill sizes="256px" className="object-cover" />
      </div>
      <div className="absolute right-0 top-0 h-44 w-64 overflow-hidden rounded-2xl shadow-2xl ring-4 ring-white/20">
        <Image src="https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=600&q=70" alt="Fresh milk" fill sizes="256px" className="object-cover" />
      </div>
      <div className="absolute bottom-0 left-16 h-44 w-64 overflow-hidden rounded-2xl shadow-2xl ring-4 ring-white/20">
        <Image src="https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?auto=format&fit=crop&w=600&q=70" alt="Fresh eggs" fill sizes="256px" className="object-cover" />
      </div>
      <div className="absolute bottom-10 right-10 h-32 w-52 overflow-hidden rounded-2xl shadow-2xl ring-4 ring-white/20">
        <Image src="https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&w=600&q=70" alt="Bananas" fill sizes="208px" className="object-cover" />
      </div>
    </div>
  );
}

function FreshProduceBanner() {
  return (
    <section className="py-4 lg:py-8">
      <div className="container">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-green-700 via-green-600 to-emerald-500 text-white">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
          <div className="grid items-center gap-6 p-8 sm:p-10 lg:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold">
                <Flame className="h-3.5 w-3.5" />
                Farm Fresh
              </span>
              <h2 className="mt-4 font-display text-2xl font-bold sm:text-3xl">
                Fresh produce, sourced daily from local farms
              </h2>
              <p className="mt-2 max-w-md text-white/90">
                We hand-pick fruits and vegetables every morning so you get the
                freshest, most nutritious produce on your table.
              </p>
              <Button
                asChild
                size="lg"
                className="mt-6 bg-white text-green-800 hover:bg-green-50"
              >
                <Link href="/category/fruits">
                  Shop Fresh
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
            <div className="hidden grid-cols-3 gap-3 lg:grid">
              {[
                { src: "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=400&q=60", label: "Veggies" },
                { src: "https://images.unsplash.com/photo-1601004890684-d8cbf643f5f2?auto=format&fit=crop&w=400&q=60", label: "Fruits" },
                { src: "https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=400&q=60", label: "Leaves" },
              ].map((img) => (
                <div key={img.label} className="relative h-40 overflow-hidden rounded-xl shadow-lg">
                  <Image src={img.src} alt={img.label} fill sizes="(max-width:1024px) 0px, 200px" className="object-cover" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function TrustSection() {
  return (
    <section className="py-12 lg:py-16">
      <div className="container">
        <SectionHeading title="Why shop with 67Croissants?" subtitle="We make fresh living easy" />
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Truck, title: "Lightning-fast delivery", desc: "Standard in 2-3 hours, express in 60 minutes in select areas." },
            { icon: Leaf, title: "Guaranteed freshness", desc: "If you're not happy with quality, we'll replace it for free." },
            { icon: ShieldCheck, title: "Safe & quality checks", desc: "Every product passes strict quality and safety checks." },
            { icon: CreditCard, title: "Flexible payment", desc: "UPI, cards or cash on delivery. Secure and simple." },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <div key={t.title} className="rounded-2xl border bg-card p-6 shadow-sm">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 font-semibold">{t.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{t.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
