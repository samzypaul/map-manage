import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireViewer } from "@/lib/session";
import { ROLE } from "@/lib/labels";
import { RoleBadge } from "@/components/status-badges";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/primitives";
import { ChangePasswordForm, ProfileForm } from "@/components/profile/profile-forms";

export const metadata: Metadata = { title: "My profile" };

export default async function ProfilePage() {
  const viewer = await requireViewer();
  const user = await db.user.findUnique({
    where: { id: viewer.id },
    select: { id: true, name: true, username: true, email: true, jobTitle: true, role: true },
  });
  if (!user) redirect("/login");

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-map-charcoal-deep">My profile</h1>
        <p className="mt-1 text-sm text-muted-foreground">You can sign in with either your username or your email.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Profile details</CardTitle>
          <CardDescription className="flex flex-wrap items-center gap-2">
            <RoleBadge role={user.role} /> {ROLE[user.role].description} Only an admin can change your role.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm user={user} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Password</CardTitle>
          <CardDescription>Enter your current password to choose a new one.</CardDescription>
        </CardHeader>
        <CardContent>
          <ChangePasswordForm />
        </CardContent>
      </Card>
    </div>
  );
}
