import { UsersAdmin } from "@/components/admin/UsersAdmin";
import { RequireSuperAdmin } from "@/components/layout/RequireAuth";

// The backend (403) is the real protection. RequireSuperAdmin only hides the page for everyone else.
export default function AdminUsersPage() {
  return (
    <RequireSuperAdmin>
      <UsersAdmin />
    </RequireSuperAdmin>
  );
}
