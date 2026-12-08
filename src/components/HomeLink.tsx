"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { roleHome } from "@/lib/roles";

export default function HomeLink({
  children,
  className,
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  const [href, setHref] = useState("/");

  useEffect(() => {
    fetch("/api/me")
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (data?.user) setHref(roleHome(data.user.role));
      })
      .catch(() => {});
  }, []);

  return (
    <Link href={href} className={className} onClick={onClick}>
      {children}
    </Link>
  );
}
