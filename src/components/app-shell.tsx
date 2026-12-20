import { Link } from "@tanstack/react-router";
import { BookOpen, FileSearch, FlaskConical, LayoutDashboard, Menu, Sparkles } from "lucide-react";
import { useState, type ReactNode } from "react";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const NAV = [
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { to: "/playground", label: "Agent Playground", icon: Sparkles },
  { to: "/test-lab", label: "Test Lab", icon: FlaskConical },
  { to: "/documents", label: "Document Explorer", icon: FileSearch },
  { to: "/api-docs", label: "API Documentation", icon: BookOpen },
] as const;

function Brand() {
  return (
    <div className="flex items-center gap-3 px-2">
      <BrandMark className="size-9 shrink-0" />
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold tracking-[0.14em] text-sidebar-accent-foreground">CONTEXT WAR</p>
        <p className="truncate text-[11px] text-sidebar-foreground/70">Evidence-Based Placement Intelligence</p>
      </div>
    </div>
  );
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-1" aria-label="Main">
      {NAV.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          activeOptions={{ exact: item.to === "/" }}
          {...(onNavigate ? { onClick: onNavigate } : {})}
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          activeProps={{ className: "bg-sidebar-accent text-sidebar-accent-foreground font-medium" }}
        >
          <item.icon className="size-4 shrink-0" />
          <span className="truncate">{item.label}</span>
        </Link>
      ))}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen bg-background lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col gap-8 bg-sidebar px-4 py-6 lg:flex">
        <Brand />
        <NavLinks />
        <div className="mt-auto rounded-lg border border-sidebar-border px-3 py-3 text-xs leading-relaxed text-sidebar-foreground/70">
          Demo mode. No sign-in needed. Decisions come from fixed rules, so the same case always gives the same answer.
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 bg-sidebar px-4 py-3 lg:hidden">
        <Brand />
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Open menu"
              className="shrink-0 text-sidebar-accent-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            >
              <Menu className="size-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 border-sidebar-border bg-sidebar p-4 pt-12">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <NavLinks onNavigate={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8 lg:py-10">{children}</main>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{description}</p>
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}
