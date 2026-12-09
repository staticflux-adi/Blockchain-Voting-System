"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "framer-motion";
import { Toaster } from "sonner";
import { AuthProvider } from "@/context/AuthContext";

export function Providers({ children }: { children: ReactNode }) {
  return (
    // reducedMotion="user": every animation in the app respects the OS "reduce motion" setting automatically
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        {children}
        <Toaster
          theme="dark"
          position="top-right"
          richColors
          closeButton
          toastOptions={{ className: "!border !border-white/10 !bg-zinc-900/90 !backdrop-blur-xl" }}
        />
      </AuthProvider>
    </MotionConfig>
  );
}
