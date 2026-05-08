import { createFileRoute, Outlet } from "@tanstack/react-router";
import { LayoutDashboard, BookOpen, ClipboardEdit, AlertTriangle } from "lucide-react";
import { RoleShell } from "@/components/RoleShell";
import type { NavItem } from "@/components/AppSidebar";

const items: NavItem[] = [
  { title: "Dashboard", url: "/teacher/dashboard", icon: LayoutDashboard },
  { title: "My Courses", url: "/teacher/courses", icon: BookOpen },
  { title: "Enter Marks", url: "/teacher/marks", icon: ClipboardEdit },
  { title: "At-Risk Students", url: "/teacher/risk", icon: AlertTriangle },
];

export const Route = createFileRoute("/teacher")({
  component: () => (
    <RoleShell requiredRole="teacher" roleLabel="Teacher" items={items}>
      <Outlet />
    </RoleShell>
  ),
});
