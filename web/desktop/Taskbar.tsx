// Adapted from Martin-R-D/WebOS. See webos/NOTICE.txt for revision and MIT license.
import { useEffect, useState } from "react";
import { useWindowStore, type Launcher } from "./webos/useWindowStore";
import { formatClock, cx } from "./webos/helpers";
import { AppIcon } from "./AppIcon";

interface TaskbarProps {
  onLaunch: (id: Launcher) => void;
  onToggleStart: () => void;
  onDismiss: () => void;
  startOpen: boolean;
}

export function Taskbar({ onToggleStart, startOpen, onLaunch, onDismiss }: TaskbarProps) {
  const windows = useWindowStore((s) => s.windows);
  const focusedId = useWindowStore((s) => s.focusedId);
  const minimizeWindow = useWindowStore((s) => s.minimizeWindow);
  const restoreWindow = useWindowStore((s) => s.restoreWindow);
  const showDesktop = useWindowStore(s => s.showDesktop);
  const [fullscreen, setFullscreen] = useState(Boolean(document.fullscreenElement));
  const [error, setError] = useState(false);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const update = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);

  useEffect(() => {
    if (!error) return;
    const id = setTimeout(() => setError(false), 3200);
    return () => clearTimeout(id);
  }, [error]);

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setError(true);
    }
  }

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 5000);
    return () => clearInterval(id);
  }, []);

  const { time, dateStr } = formatClock(now);

  function handleAppClick(winId: string, isMinimized: boolean) {
    if (focusedId === winId && !isMinimized) {
      minimizeWindow(winId);
    } else {
      restoreWindow(winId);
    }
  }

  const screenLabel = fullscreen ? "Exit full screen" : "Enter full screen";
  return (
    <nav className="taskbar" aria-label="Taskbar"
      onClickCapture={e => { if (!(e.target as Element).closest(".taskbar__start")) onDismiss() }}>
      <button
        className={cx("taskbar__start", startOpen && "taskbar__start--active")}
        title="Start" aria-expanded={startOpen} aria-label="Start" onClick={onToggleStart}
      >
        <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24">
          {[4, 12, 20].flatMap(x => [4, 12, 20].map(y =>
            <circle key={x + '-' + y} cx={x} cy={y} r="2.6" fill="#194e93"/>))}
        </svg>
      </button>
      <button title="New browser window" aria-label="New browser window" onClick={() => onLaunch("browser")}>
        <AppIcon id="browser" size={27}/>
      </button>
      <button title="Open Downloads" aria-label="Open Downloads" onClick={() => onLaunch("downloads")}>
        <AppIcon id="downloads" size={27}/>
      </button>
      <div className="taskbar__apps">
        {windows.map(w =>
          <button key={w.id} title={w.title} aria-label={w.title} aria-pressed={focusedId === w.id}
            onClick={() => handleAppClick(w.id, w.isMinimized)}>
            <AppIcon id={w.appId} size={24}/>
            <span>{w.title}</span>
          </button>
        )}
      </div>
      {document.fullscreenEnabled &&
        <button onClick={toggleFullscreen} title={screenLabel} aria-label={screenLabel}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" stroke="currentColor" fill="none" strokeWidth="1.5">
            <path d={fullscreen ? "M1 6h5V1m6 0v5h5M1 12h5v5m6 0v-5h5" : "M1 6V1h5m6 0h5v5M1 12v5h5m6 0h5v-5"}/>
          </svg>
        </button>
      }
      {error && <span role="status">Full screen is unavailable in this browser.</span>}
      <time dateTime={now.toISOString()} title={now.toLocaleDateString("en-US", { dateStyle: "full" })}>
        {time}<br/>{dateStr}
      </time>
      <button className="taskbar__show" aria-label="Show desktop" title="Show desktop" onClick={showDesktop}/>
    </nav>
  );
}
