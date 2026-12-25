// Adapted from Martin-R-D/WebOS. See webos/NOTICE.txt for revision and MIT license.
import { create } from "zustand";
import type { DesktopFile } from "../files";
import { clamp } from "./helpers";

export type Launcher = "xero" | "bank" | "browser" | "accounting" | "stripe" | "shopify" | "shipstation" | "quickbooks" | "gmail" | "drive" | "sheets" | "downloads";
type Launch = { appId: Launcher } | { appId: "file"; file: DesktopFile };
export type WindowState = Launch & {
  id: string;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  isMinimized: boolean;
  isMaximized: boolean;
  prevBounds?: { x: number; y: number; width: number; height: number };
};

export const TASKBAR_HEIGHT = 48;
type Bounds = Pick<WindowState, "x" | "y" | "width" | "height">;

function fit(b: Bounds): Bounds {
  const vw = window.innerWidth;
  const vh = Math.max(1, window.innerHeight - TASKBAR_HEIGHT);
  const width = Math.min(vw, b.width);
  const height = Math.min(vh, b.height);
  return {
    width, height,
    x: clamp(b.x, 0, vw - width),
    y: clamp(b.y, 0, vh - height),
  };
}

function topVisible(windows: WindowState[]) {
  return windows.filter(w => !w.isMinimized).sort((a, b) => b.zIndex - a.zIndex)[0]?.id ?? null;
}

interface WindowStoreState {
  fitViewport: () => void;
  showDesktop: () => void;
  windows: WindowState[];
  focusedId: string | null;
  topZIndex: number;
  openWindow: (params: Launch & { title: string; width: number; height: number; x?: number }) => string;
  closeWindow: (id: string) => void;
  focusWindow: (id: string) => void;
  minimizeWindow: (id: string) => void;
  toggleMaximize: (id: string) => void;
  moveWindow: (id: string, x: number, y: number) => void;
  setBounds: (id: string, b: Bounds) => void;
  setTitle: (id: string, title: string) => void;
  restoreWindow: (id: string) => void;
}

export const useWindowStore = create<WindowStoreState>()((set, get) => ({
  fitViewport: () => set((state) => ({
    windows: state.windows.map(w => w.isMaximized ? w : { ...w, ...fit(w) }),
  })),
  showDesktop: () => set((state) => ({
    focusedId: null,
    windows: state.windows.map(w => ({ ...w, isMinimized: true })),
  })),
  windows: [],
  focusedId: null,
  topZIndex: 100,

  openWindow: (params) => {
    const id = `window-${get().topZIndex + 1}`;
    const { windows, topZIndex } = get();
    const newZ = topZIndex + 1;
    const cascade = windows.length % 6;
    const win: WindowState = {
      id,
      ...params,
      ...fit({
        width: params.width,
        height: params.height,
        x: params.x ?? Math.max(110, (window.innerWidth - params.width) / 2) + cascade * 26,
        y: Math.max(16, (window.innerHeight - TASKBAR_HEIGHT - params.height) / 2) + cascade * 24,
      }),
      zIndex: newZ,
      isMinimized: false,
      isMaximized: false,
    };
    set({
      windows: [...windows, win],
      topZIndex: newZ,
      focusedId: id,
    });
    return id;
  },

  closeWindow: (id) => {
    set((state) => {
      const remaining = state.windows.filter((w) => w.id !== id);
      return {
        windows: remaining,
        focusedId: state.focusedId === id ? topVisible(remaining) : state.focusedId,
      };
    });
  },

  focusWindow: (id) => {
    if (get().focusedId === id || !get().windows.some(w => w.id === id)) return;
    set((state) => {
      const newZ = state.topZIndex + 1;
      return {
        topZIndex: newZ,
        focusedId: id,
        windows: state.windows.map((w) =>
          w.id === id ? { ...w, zIndex: newZ, isMinimized: false } : w,
        ),
      };
    });
  },

  minimizeWindow: (id) => {
    set((state) => ({
      windows: state.windows.map((w) =>
        w.id === id ? { ...w, isMinimized: true } : w,
      ),
      focusedId: state.focusedId === id ? topVisible(state.windows.filter(w => w.id !== id)) : state.focusedId,
    }));
  },

  toggleMaximize: (id) => {
    const { focusWindow } = get();
    set((state) => {
      return {
        windows: state.windows.map((w) => {
          if (w.id !== id) return w;
          if (w.isMaximized) {
            return {
              ...w,
              isMaximized: false,
              ...fit(w.prevBounds ?? w),
              prevBounds: undefined,
            };
          }
          return {
            ...w,
            isMaximized: true,
            prevBounds: { x: w.x, y: w.y, width: w.width, height: w.height },
            x: 0,
            y: 0,
            width: window.innerWidth,
            height: window.innerHeight - TASKBAR_HEIGHT,
          };
        }),
      };
    });
    focusWindow(id);
  },

  moveWindow: (id, x, y) => {
    set((state) => ({
      windows: state.windows.map((w) => (w.id === id ? { ...w, x, y } : w)),
    }));
  },

  setBounds: (id, b) => {
    set((state) => ({
      windows: state.windows.map((w) => (w.id === id ? { ...w, ...b } : w)),
    }));
  },

  setTitle: (id, title) => {
    if (get().windows.find(w => w.id === id)?.title === title) return;
    set((state) => ({
      windows: state.windows.map((w) => (w.id === id ? { ...w, title } : w)),
    }));
  },

  restoreWindow: (id) => get().focusWindow(id),
}));
