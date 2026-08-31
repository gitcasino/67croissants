"use client";

import { useState, FormEvent, useEffect } from "react";
import { Loader2, User, Lock, Bell, Shield } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export function SettingsForm({
  initialName,
  initialPhone,
}: {
  initialName: string;
  initialPhone: string;
}) {
  const [profile, setProfile] = useState({ name: initialName, phone: initialPhone });
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "" });
  const [loadingPw, setLoadingPw] = useState(false);
  const [prefs, setPrefs] = useState({
    orderUpdates: true,
    promotional: false,
    localOffers: true,
  });

  useEffect(() => {
    setProfile({ name: initialName, phone: initialPhone });
  }, [initialName, initialPhone]);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setLoadingProfile(true);
    try {
      const res = await fetch("/api/account/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not update profile");
        return;
      }
      toast.success("Profile updated");
    } catch {
      toast.error("Something went wrong");
    } finally {
      setLoadingProfile(false);
    }
  };

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (pw.newPassword.length < 6) {
      toast.error("New password must be at least 6 characters");
      return;
    }
    setLoadingPw(true);
    try {
      const res = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pw),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not change password");
        return;
      }
      toast.success("Password changed successfully");
      setPw({ currentPassword: "", newPassword: "" });
    } catch {
      toast.error("Something went wrong");
    } finally {
      setLoadingPw(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">Manage your account preferences</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5 text-primary" />
            Profile
          </CardTitle>
          <CardDescription>Update your personal information</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveProfile} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="set-name">Full name</Label>
              <Input id="set-name" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="set-phone">Mobile number</Label>
              <Input id="set-phone" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} inputMode="numeric" />
            </div>
            <Button type="submit" disabled={loadingProfile}>
              {loadingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Changes
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-primary" />
            Password
          </CardTitle>
          <CardDescription>Change your account password</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={changePassword} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cur-pw">Current password</Label>
              <Input id="cur-pw" type="password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-pw">New password</Label>
              <Input id="new-pw" type="password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
            </div>
            <Button type="submit" disabled={loadingPw}>
              {loadingPw && <Loader2 className="h-4 w-4 animate-spin" />}
              Update Password
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-primary" />
            Notifications
          </CardTitle>
          <CardDescription>Choose what you&apos;d like to hear about</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ToggleRow label="Order updates" desc="Status changes and delivery alerts" checked={prefs.orderUpdates} onChange={(v) => setPrefs({ ...prefs, orderUpdates: v })} />
          <ToggleRow label="Promotional offers" desc="Deals and discounts in your inbox" checked={prefs.promotional} onChange={(v) => setPrefs({ ...prefs, promotional: v })} />
          <ToggleRow label="Local offers" desc="Fresh picks near you" checked={prefs.localOffers} onChange={(v) => setPrefs({ ...prefs, localOffers: v })} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Security
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Two-factor authentication</span>
            <span className="font-medium">Coming soon</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Active sessions</span>
            <span className="font-medium">1 device</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ToggleRow({ label, desc, checked, onChange }: { label: string; desc: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="font-medium">{label}</p>
        <p className="text-sm text-muted-foreground">{desc}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
