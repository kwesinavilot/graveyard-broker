"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";

// Header link that marks the current page and shows a small candle flicker
// while its navigation is pending (useLinkStatus).

function PendingDot() {
  const { pending } = useLinkStatus();
  return <span aria-hidden="true" className={`link-pending ml-1 inline-block h-1.5 w-1.5 rounded-full bg-amber ${pending ? "is-pending" : ""}`} />;
}

export function NavLink({ href, children, className = "", ...rest }: ComponentProps<typeof Link> & { href: string }) {
  const path = usePathname();
  const active = path === href || (href !== "/" && path.startsWith(`${href}/`));
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`relative inline-flex items-center transition-colors hover:text-amber ${active ? "text-amber" : ""} ${className}`}
      {...rest}
    >
      {children}
      <PendingDot />
    </Link>
  );
}

/** Same pending hint for links inside cards and lists. */
export function PendingLink(props: ComponentProps<typeof Link>) {
  return (
    <Link {...props}>
      {props.children}
      <CardPending />
    </Link>
  );
}

function CardPending() {
  const { pending } = useLinkStatus();
  return <span aria-hidden="true" className={`card-pending ${pending ? "is-pending" : ""}`} />;
}
