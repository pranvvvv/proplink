"use client";

import Link from "next/link";
import { Theme } from "@astryxdesign/core/theme";
import { LinkProvider } from "@astryxdesign/core/Link";
import { LayerProvider } from "@astryxdesign/core/Layer";
import { proplinkTheme } from "@/theme/proplink";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <Theme theme={proplinkTheme}>
      <LinkProvider component={Link}>
        <LayerProvider>{children}</LayerProvider>
      </LinkProvider>
    </Theme>
  );
}
