/// <reference types="vite/client" />

import type { ElectronApi } from "@/types/electron";

declare global {
  interface Window {
    api: ElectronApi;
  }
}

export {};
