"use client";

import { useEffect, useState } from "react";
import { apiGet } from "@/lib/api";
import type { AppUser } from "@/types/user";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { VerifiedBadge } from "@/components/shared/VerifiedBadge";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AppUser[]>([]);

  useEffect(() => {
    void apiGet<{ users?: AppUser[] }>("/api/users")
      .then((d) => setUsers(d.users ?? (Array.isArray(d) ? d : [])))
      .catch(console.error);
  }, []);

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold">User management</h1>
      <div className="mt-4 overflow-hidden rounded-xl border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="px-4 py-3 text-left">User</th>
              <th className="px-4 py-3 text-left">Role</th>
              <th className="px-4 py-3 text-left">Verified</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.clerkId} className="border-t border-border">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={u.image} />
                      <AvatarFallback>
                        {(u.firstName ?? "?")[0]}
                      </AvatarFallback>
                    </Avatar>
                    <span>
                      {u.firstName} {u.lastName}
                      {u.isVerified && (
                        <VerifiedBadge size={14} className="ml-1 inline" />
                      )}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3 capitalize">{u.role ?? "user"}</td>
                <td className="px-4 py-3">
                  {u.isVerified ? "Yes" : "No"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
