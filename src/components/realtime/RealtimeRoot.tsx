"use client";

import React, { useState, type ReactNode } from "react";
import {
  createRealtimeClient,
  nodePostgresParsers,
} from "@neon/realtime/client";
import { RealtimeProvider } from "@neon/realtime-react";

interface RealtimeRootProps {
  children: ReactNode;
}

export function RealtimeRoot({ children }: RealtimeRootProps) {
  const realtimeUrl = process.env.NEXT_PUBLIC_NEON_REALTIME_URL?.trim();

  const [client] = useState(() =>
    realtimeUrl
      ? createRealtimeClient({
          url: realtimeUrl,
          parsers: nodePostgresParsers,
        })
      : null
  );

  if (!client) {
    return <>{children}</>;
  }

  return <RealtimeProvider client={client}>{children}</RealtimeProvider>;
}
