"use client";

import React, { type ReactNode, useState } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/** The one query cache, for the whole app. The wallet code is not here: see Web3Context. */
const QueryProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [client] = useState(() => new QueryClient());
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
};

export default QueryProvider;
