import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, type FormEvent } from "react";
import { GraduationCap, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useAuth, roleHomePath } from "@/lib/auth";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  const { signIn, role, user, loading } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user && role) {
      navigate({ to: roleHomePath(role) });
    }
  }, [loading, user, role, navigate]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const { error } = await signIn(email.trim(), password);
    setSubmitting(false);
    if (error) {
      toast.error("Sign in failed", { description: error });
      return;
    }
    toast.success("Welcome back");
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{ background: "var(--gradient-hero)" }}
    >
      <div className="w-full max-w-md">
        <div className="bg-card rounded-2xl p-8 shadow-2xl border border-border">
          <div className="flex flex-col items-center text-center mb-6">
            <div className="h-14 w-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-3">
              <GraduationCap className="h-7 w-7" />
            </div>
            <h1 className="text-2xl font-bold">EduResult Portal</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Sign in to access your dashboard
            </p>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Sign in"}
            </Button>
          </form>

          <div className="mt-6 pt-6 border-t border-border">
            <p className="text-xs text-muted-foreground text-center mb-3 font-medium">
              Demo accounts
            </p>
            <div className="space-y-1.5 text-xs text-muted-foreground">
              <DemoRow label="Admin" email="admin@resultportal.com" pwd="Admin@123" onPick={(e, p) => { setEmail(e); setPassword(p); }} />
              <DemoRow label="Teacher" email="teacher@example.com" pwd="Teacher@123" onPick={(e, p) => { setEmail(e); setPassword(p); }} />
              <DemoRow label="Student" email="student@example.com" pwd="Student@123" onPick={(e, p) => { setEmail(e); setPassword(p); }} />
            </div>
          </div>
        </div>
        <p className="text-center text-xs text-white/80 mt-4">
          University Result Management with AI Risk Prediction
        </p>
      </div>
    </div>
  );
}

function DemoRow({
  label, email, pwd, onPick,
}: { label: string; email: string; pwd: string; onPick: (e: string, p: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onPick(email, pwd)}
      className="w-full flex items-center justify-between px-3 py-2 rounded-md hover:bg-accent transition-colors text-left"
    >
      <span className="font-medium text-foreground">{label}</span>
      <span className="font-mono text-[10px]">{email}</span>
    </button>
  );
}
