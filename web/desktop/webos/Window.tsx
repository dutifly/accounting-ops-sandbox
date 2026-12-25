// Adapted from Martin-R-D/WebOS. See webos/NOTICE.txt for revision and MIT license.
import { useEffect, useRef, type ReactNode } from "react";
import { useWindowStore, type WindowState, TASKBAR_HEIGHT } from "./useWindowStore";
import { cx, useCompact } from "./helpers";
import { AppIcon } from "../AppIcon";
import "./Window.css";

const RESIZE_DIRS = ["n", "s", "e", "w", "ne", "nw", "se", "sw"] as const;
type ResizeDir = (typeof RESIZE_DIRS)[number];

export function Window({ win, children }: { win: WindowState; children: ReactNode }) {
  const compact = useCompact();
  const cleanup = useRef<(() => void) | null>(null);
  useEffect(() => () => cleanup.current?.(), []);
  useEffect(() => {
    if (compact) cleanup.current?.();
  }, [compact]);
  const focusedId = useWindowStore((s) => s.focusedId);
  const focusWindow = useWindowStore((s) => s.focusWindow);
  const closeWindow = useWindowStore((s) => s.closeWindow);
  const minimizeWindow = useWindowStore((s) => s.minimizeWindow);
  const toggleMaximize = useWindowStore((s) => s.toggleMaximize);
  const moveWindow = useWindowStore((s) => s.moveWindow);
  const setBounds = useWindowStore((s) => s.setBounds);

  const minW = 320;
  const minH = Math.min(260, window.innerHeight - TASKBAR_HEIGHT);

  function onTitlePointerDown(e: React.PointerEvent) {
    if ((e.target as HTMLElement).closest(".window__btn")) return;
    if (compact || win.isMaximized || e.button !== 0) return;
    cleanup.current?.();
    focusWindow(win.id);

    e.currentTarget.setPointerCapture?.(e.pointerId);
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = win.x;
    const origY = win.y;
    const SNAP_THRESHOLD = 12;

    // Create preview overlay
    const preview = document.createElement("div");
    preview.style.position = "fixed";
    preview.style.pointerEvents = "none";
    preview.style.zIndex = "999999";
    preview.style.backgroundColor = "rgba(102, 174, 255, 0.2)";
    preview.style.border = "2px solid rgba(155, 215, 255, 0.9)";
    preview.style.display = "none";
    document.querySelector(".desktop")?.appendChild(preview);

    function onPointerMove(ev: PointerEvent) {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      let nextX = origX + dx;
      let nextY = origY + dy;
      const vw = window.innerWidth;
      const vh = window.innerHeight - TASKBAR_HEIGHT;

      // Boundary constraints
      nextX = Math.max(0, Math.min(nextX, vw - win.width));
      nextY = Math.max(0, Math.min(nextY, vh - win.height));
      moveWindow(win.id, nextX, nextY);

      // Show snap preview based on proximity to edges
      const distToLeft = ev.clientX;
      const distToRight = vw - ev.clientX;
      const distToTop = ev.clientY;

      if (distToLeft < SNAP_THRESHOLD) {
        preview.style.display = "block";
        preview.style.left = "0";
        preview.style.top = "0";
        preview.style.width = vw / 2 + "px";
        preview.style.height = vh + "px";
      } else if (distToRight < SNAP_THRESHOLD) {
        preview.style.display = "block";
        preview.style.left = vw / 2 + "px";
        preview.style.top = "0";
        preview.style.width = vw / 2 + "px";
        preview.style.height = vh + "px";
      } else if (distToTop < SNAP_THRESHOLD) {
        preview.style.display = "block";
        preview.style.left = "0";
        preview.style.top = "0";
        preview.style.width = vw + "px";
        preview.style.height = vh + "px";
      } else {
        preview.style.display = "none";
      }
    }

    function onPointerUp(ev: PointerEvent) {
      cleanup.current?.();

      // Snap to edges
      const vw = window.innerWidth;
      const vh = window.innerHeight - TASKBAR_HEIGHT;
      const distToLeft = ev.clientX;
      const distToRight = vw - ev.clientX;
      const distToTop = ev.clientY;

      const moved =
        Math.abs(ev.clientX - startX) > 3 || Math.abs(ev.clientY - startY) > 3;

      if (!moved) {
        // plain click, no snapping
      } else if (distToLeft < SNAP_THRESHOLD) {
        setBounds(win.id, { x: 0, y: 0, width: vw / 2, height: vh });
      } else if (distToRight < SNAP_THRESHOLD) {
        setBounds(win.id, { x: vw / 2, y: 0, width: vw / 2, height: vh });
      } else if (distToTop < SNAP_THRESHOLD) {
        toggleMaximize(win.id);
      }
    }

    cleanup.current = () => {
      document.body.classList.remove("dragging");
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("blur", cancel);
      preview.remove();
      cleanup.current = null;
    };
    function cancel() {
      cleanup.current?.();
    }
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("blur", cancel);
    document.body.classList.add("dragging");
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
  }

  function onResizeStart(e: React.PointerEvent, dir: ResizeDir) {
    if (compact || e.button !== 0) return;
    cleanup.current?.();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    e.stopPropagation();
    focusWindow(win.id);

    const start = {
      mx: e.clientX,
      my: e.clientY,
      x: win.x,
      y: win.y,
      w: win.width,
      h: win.height,
    };

    function onMove(ev: PointerEvent) {
      const dx = ev.clientX - start.mx;
      const dy = ev.clientY - start.my;
      let { x, y } = start;
      let w = start.w;
      let h = start.h;

      if (dir.includes("e")) w = Math.min(start.w + dx, window.innerWidth - start.x);
      if (dir.includes("s")) h = Math.min(start.h + dy, window.innerHeight - TASKBAR_HEIGHT - start.y);
      if (dir.includes("w")) {
        x = Math.max(0, start.x + dx);
        w = start.x + start.w - x;
      }
      if (dir.includes("n")) {
        y = Math.max(0, start.y + dy);
        h = start.y + start.h - y;
      }

      if (w < minW) {
        if (dir.includes("w")) x = start.x + (start.w - minW);
        w = minW;
      }
      if (h < minH) {
        if (dir.includes("n")) y = start.y + (start.h - minH);
        h = minH;
      }

      setBounds(win.id, { x, y, width: w, height: h });
    }

    function onUp() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("blur", onUp);
      document.body.classList.remove("is-resizing");
      cleanup.current = null;
    }

    cleanup.current = onUp;
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("blur", onUp);
    document.body.classList.add("is-resizing");
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  const hidden = win.isMinimized || (compact && win.id !== focusedId);
  const windowRef = useRef<HTMLDivElement>(null);
  const lastFocused = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (hidden || win.id !== focusedId) return;
    const element = windowRef.current;
    if (!element || element.contains(document.activeElement)) return;
    const target = lastFocused.current?.isConnected
      ? lastFocused.current
      : element;
    target.focus({ preventScroll: true });
  }, [hidden, focusedId, win.id]);


  return (
    <div
      ref={windowRef}
      tabIndex={-1}
      onFocusCapture={(event) => {
        if (event.target !== event.currentTarget)
          lastFocused.current = event.target;
      }}
      hidden={hidden}
      inert={hidden}
      role="dialog"
      aria-label={win.title}
      className={cx(
        "window",
        compact && "window--compact",
        win.id === focusedId && "window--focused",
        win.isMaximized && "window--maximized",
      )}
      style={
        compact
          ? { zIndex: win.zIndex }
          : win.isMaximized
            ? {
                left: 0,
                top: 0,
                width: "100vw",
                height: "calc(100dvh - var(--taskbar-height))",
                zIndex: win.zIndex,
              }
            : {
                left: win.x,
                top: win.y,
                width: win.width,
                height: win.height,
                zIndex: win.zIndex,
              }
      }
      onPointerDownCapture={() => focusWindow(win.id)}
    >
      <div
        className="window__titlebar"
        onPointerDown={onTitlePointerDown}
        onDoubleClick={(e) => {
          if (!compact && !(e.target as HTMLElement).closest(".window__btn"))
            toggleMaximize(win.id);
        }}
      >
        <div className="window__title-left">
          <AppIcon id={win.appId} size={18} />
          <span className="window__title">{win.title}</span>
        </div>
        <div className="window__controls">
          <button
            aria-label="Minimize window"
            className="window__btn"
            onClick={(e) => {
              e.stopPropagation();
              minimizeWindow(win.id);
            }}
          >
            <svg width="14" height="14" aria-hidden="true"><path d="M2 7.5h10" stroke="currentColor" /></svg>
          </button>
          {!compact && (
            <button
              aria-label={win.isMaximized ? "Restore window" : "Maximize window"}
              className="window__btn"
              onClick={(e) => {
                e.stopPropagation();
                toggleMaximize(win.id);
              }}
            >
              <svg width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor">
                <path d={win.isMaximized ? "M1.5 4.5h8v8h-8z M4.5 3V1.5h8v8H11" : "M2.5 2.5h9v9h-9z"} />
              </svg>
            </button>
          )}
          <button
            aria-label="Close window"
            className="window__btn window__btn--close"
            onClick={(e) => {
              e.stopPropagation();
              closeWindow(win.id);
            }}
          >
            <svg width="14" height="14" aria-hidden="true"><path d="m2 2 10 10M2 12 12 2" stroke="currentColor" /></svg>
          </button>
        </div>
      </div>
      <div className="window__body">
        {children}
      </div>
      {!compact &&
        !win.isMaximized &&
        RESIZE_DIRS.map((dir) => (
          <div
            key={dir}
            className={`window__resize window__resize--${dir}`}
            onPointerDown={(e) => onResizeStart(e, dir)}
          />
        ))}
    </div>
  );
}
