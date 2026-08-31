import {
  Mail,
  Phone,
  MapPin,
  Clock,
  MessageCircle,
  Send,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

export const metadata = { title: "Contact Us" };

const CHANNELS = [
  {
    icon: Phone,
    title: "Call us",
    desc: "Mon-Sat, 9AM to 9PM",
    value: "+91 98765 43210",
  },
  {
    icon: Mail,
    title: "Email us",
    desc: "We reply within 24 hours",
    value: "support@freshmart.com",
  },
  {
    icon: MapPin,
    title: "Visit us",
    desc: "Head office",
    value: "FreshMart HQ, MG Road, Bengaluru",
  },
  {
    icon: Clock,
    title: "Working hours",
    desc: "Delivery available",
    value: "7AM - 11PM daily",
  },
];

export default function ContactPage() {
  return (
    <div className="container py-10">
      <div className="max-w-2xl">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
          <MessageCircle className="h-3.5 w-3.5" />
          We&apos;re here to help
        </span>
        <h1 className="mt-4 font-display text-3xl font-bold tracking-tight md:text-5xl">
          Get in touch with us
        </h1>
        <p className="mt-4 text-muted-foreground md:text-lg">
          Questions about an order, a refund, or a product? Our friendly support team
          is always ready to help. Reach out through any channel below.
        </p>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-5">
        {/* Channels */}
        <div className="space-y-4 lg:col-span-2">
          {CHANNELS.map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.title} className="flex items-start gap-4 rounded-2xl border bg-card p-5 shadow-sm">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-semibold">{c.title}</p>
                  <p className="text-sm text-muted-foreground">{c.desc}</p>
                  <p className="mt-1 text-sm font-medium">{c.value}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Form */}
        <div className="rounded-2xl border bg-card p-6 shadow-sm lg:col-span-3">
          <h2 className="font-display text-xl font-bold">Send us a message</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Fill out the form and we&apos;ll get back to you shortly.
          </p>
          <form className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="c-name">Your name</Label>
                <Input id="c-name" name="name" placeholder="John Doe" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-email">Email</Label>
                <Input id="c-email" name="email" type="email" placeholder="you@example.com" required />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-subject">Subject</Label>
              <Input id="c-subject" name="subject" placeholder="How can we help?" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-message">Message</Label>
              <Textarea id="c-message" name="message" rows={5} placeholder="Write your message here..." required />
            </div>
            <Button type="submit" className="w-full sm:w-auto">
              <Send className="h-4 w-4" />
              Send Message
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
