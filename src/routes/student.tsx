import { createFileRoute, Outlet } from "@tanstack/react-router";
import { LayoutDashboard, FileText, AlertTriangle } from "lucide-react";
import { RoleShell } from "@/components/RoleShell";
import type { NavItem } from "@/components/AppSidebar";

const items: NavItem[] = [
  { title: "Dashboard", url: "/student/dashboard", icon: LayoutDashboard },
  { title: "View Results", url: "/student/results", icon: FileText },
  { title: "Academic Risk", url: "/student/risk", icon: AlertTriangle },
];

export const Route = createFileRoute("/student")({
  component: () => (
    <RoleShell requiredRole="student" roleLabel="Student" items={items}>
      <Outlet />
    </RoleShell>
  ),
});
