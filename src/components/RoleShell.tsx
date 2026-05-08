import { type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useAuth, roleHomePath, type AppRole } from "@/lib/auth";
import { useEffect } from "react";
import { Loader2 } from "lucide-react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar, type NavItem } from "@/components/AppSidebar";

export function RoleShell({
  requiredRole,
  roleLabel,
  items,
  children,
}: {
  requiredRole: AppRole;
  roleLabel: string;
  items: NavItem[];
  children: ReactNode;
}) {
  const { user, role, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    if (!user) navigate({ to: "/login" });
    else if (role && role !== requiredRole) navigate({ to: roleHomePath(role) });
  }, [user, role, loading, requiredRole, navigate]);

  if (loading || !user || role !== requiredRole) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar items={items} roleLabel={roleLabel} />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 border-b border-border bg-card flex items-center px-4 gap-3 sticky top-0 z-10">
            <SidebarTrigger />
            <div className="font-semibold">{roleLabel} Portal</div>
          </header>
          <main className="flex-1 p-4 md:p-6 overflow-x-auto">{children}</main>
        </div>
      </div>
    </SidebarProvider>
  );
}
