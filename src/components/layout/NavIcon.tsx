import {
  BookOpen,
  Briefcase,
  Boxes,
  Calendar,
  CalendarClock,
  Clock,
  FilePenLine,
  FileText,
  LayoutDashboard,
  Shield,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { NavIconName } from "@/lib/navigation";

const icons: Record<NavIconName, LucideIcon> = {
  dashboard: LayoutDashboard,
  quotes: FilePenLine,
  jobs: Briefcase,
  invoices: FileText,
  contacts: Users,
  calendar: Calendar,
  inventory: Boxes,
  schedule: CalendarClock,
  timeClock: Clock,
  catalogue: BookOpen,
  admin: Shield,
};

export function NavIcon({ name, className }: { name: NavIconName; className?: string }) {
  const Icon = icons[name];
  return <Icon className={className ?? "h-4 w-4"} aria-hidden="true" />;
}
