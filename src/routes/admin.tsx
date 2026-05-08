import { createFileRoute, Outlet } from "@tanstack/react-router";
import { LayoutDashboard, Users, BookOpen, ClipboardCheck, Brain } from "lucide-react";
import { RoleShell } from "@/components/RoleShell";
import type { NavItem } from "@/components/AppSidebar";

const items: NavItem[] = [
  { title: "Dashboard", url: "/admin/dashboard", icon: LayoutDashboard },
  { title: "Manage Users", url: "/admin/users", icon: Users },
  { title: "Manage Courses", url: "/admin/courses", icon: BookOpen },
  { title: "Approve Results", url: "/admin/approve", icon: ClipboardCheck },
  { title: "AI Risk Reports", url: "/admin/risk", icon: Brain },
];

export const Route = createFileRoute("/admin")({
  component: () => (
    <RoleShell requiredRole="admin" roleLabel="Admin" items={items}>
      <Outlet />
    </RoleShell>
  ),
});
