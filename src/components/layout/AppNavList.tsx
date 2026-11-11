"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isNavItemActive, type NavItem } from "@/lib/navigation";
import { NavIcon } from "@/components/layout/NavIcon";

type AppNavListProps = {
  items: readonly NavItem[];
  variant: "sidebar" | "drawer";
  onNavigate?: () => void;
};

function sidebarClassName(active: boolean) {
  return `flex items-center gap-2.5 rounded-md border-l-[3px] px-2.5 py-2 text-sm font-medium transition ${
    active
      ? "border-brand-800 bg-brand-700 text-white shadow-sm"
      : "border-transparent text-brand-800 hover:bg-white/55 hover:text-brand-900"
  }`;
}

function drawerClassName(active: boolean) {
  return `flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium transition ${
    active ? "bg-brand-50 text-brand-800" : "text-slate-700 hover:bg-slate-50"
  }`;
}

export function AppNavList({ items, variant, onNavigate }: AppNavListProps) {
  const pathname = usePathname();
  const iconClassName = variant === "drawer" ? "h-[18px] w-[18px]" : undefined;

  return (
    <div className="space-y-1">
      {items.map((item) => {
        const active = isNavItemActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={variant === "sidebar" ? sidebarClassName(active) : drawerClassName(active)}
            onClick={onNavigate}
          >
            <NavIcon name={item.icon} className={iconClassName} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </div>
  );
}
