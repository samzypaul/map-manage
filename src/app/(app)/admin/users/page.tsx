import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireViewer } from "@/lib/session";
import { can } from "@/lib/permissions";
import { ROLE, enumKeys } from "@/lib/labels";
import { RoleBadge } from "@/components/status-badges";
import { Avatar, Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/primitives";
import { ActiveToggle, AddUserForm, DeleteUserButton, RoleSelect } from "@/components/admin/user-controls";
import { EditUserButton } from "@/components/profile/profile-forms";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Users & roles" };

export default async function UsersPage() {
  const viewer = await requireViewer();
  if (!can.manageUsers(viewer)) notFound();

  const users = await db.user.findMany({
    orderBy: [{ isActive: "desc" }, { role: "asc" }, { name: "asc" }],
    include: {
      _count: {
        select: { assignedTasks: { where: { status: { not: "DONE" } } }, reviewAssignments: true, ownedProjects: true, comments: true },
      },
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-map-charcoal-deep">Users &amp; roles</h1>
        <p className="mt-1 text-sm text-muted-foreground">Control who can see task boards, who signs off, and who manages projects.</p>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {enumKeys(ROLE).map((r) => (
          <Card key={r} className="p-4">
            <RoleBadge role={r} />
            <p className="mt-2 text-sm text-muted-foreground">{ROLE[r].description}</p>
            <p className="mt-2 text-xs font-medium">{users.filter((u) => u.role === r && u.isActive).length} active</p>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add a user</CardTitle>
          <CardDescription>For SSO, connect your identity provider in <code className="font-mono text-xs">src/auth.ts</code>. Roles are still managed here.</CardDescription>
        </CardHeader>
        <CardContent>
          <AddUserForm />
        </CardContent>
      </Card>

      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b bg-muted/50 text-left text-xs tracking-wide text-muted-foreground uppercase">
              <th className="px-4 py-3 font-medium">Person</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium">Open tasks</th>
              <th className="px-4 py-3 font-medium">Review requests</th>
              <th className="px-4 py-3 font-medium">Account</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className={cn("border-b last:border-0", !u.isActive && "opacity-60")}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={u.name} />
                    <div className="min-w-0">
                      <p className="font-medium">
                        {u.name} {u.id === viewer.id ? <span className="font-normal text-muted-foreground">(you)</span> : null}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        @{u.username} · {u.email}
                        {u.jobTitle ? ` · ${u.jobTitle}` : ""}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <RoleSelect userId={u.id} role={u.role} />
                </td>
                <td className="px-4 py-3 text-muted-foreground">{u._count.assignedTasks}</td>
                <td className="px-4 py-3 text-muted-foreground">{u._count.reviewAssignments}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    {!u.isActive ? <Badge variant="muted">Deactivated</Badge> : null}
                    <EditUserButton user={{ id: u.id, name: u.name, username: u.username, email: u.email, jobTitle: u.jobTitle }} />
                    <ActiveToggle userId={u.id} isActive={u.isActive} isSelf={u.id === viewer.id} />
                    <DeleteUserButton
                      userId={u.id}
                      name={u.name}
                      isSelf={u.id === viewer.id}
                      ownedProjects={u._count.ownedProjects}
                      hasReviewHistory={u._count.comments > 0}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
