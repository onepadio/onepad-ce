import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useDispatch, useSelector } from "react-redux";
import isElectron from "is-electron";
import { ChevronLeft, ChevronRight } from "react-bootstrap-icons";

import {
  getSortedTabIdsForWindow,
  switchAppTab,
  switchBrowserTab,
} from "../../util/browserTabGroups";
import { sessionActions } from "../../store/session-slice";

import "./AppTabDotIndicator.css";

type Position = { x: number; y: number };

const STORAGE_PREFIX = "app-tab-dot-indicator-pos:";
const VIEWPORT_MARGIN = 8;
const DRAG_THRESHOLD_PX = 4;

function isEditableElement(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.isContentEditable) return true;
  return false;
}

function clampPosition(pos: Position, width: number, height: number): Position {
  const maxX = Math.max(VIEWPORT_MARGIN, window.innerWidth - width - VIEWPORT_MARGIN);
  const maxY = Math.max(VIEWPORT_MARGIN, window.innerHeight - height - VIEWPORT_MARGIN);
  return {
    x: Math.min(Math.max(VIEWPORT_MARGIN, pos.x), maxX),
    y: Math.min(Math.max(VIEWPORT_MARGIN, pos.y), maxY),
  };
}

function loadSavedPosition(windowId: string): Position | null {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + windowId);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      typeof parsed?.x === "number" &&
      typeof parsed?.y === "number" &&
      Number.isFinite(parsed.x) &&
      Number.isFinite(parsed.y)
    ) {
      return { x: parsed.x, y: parsed.y };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function savePosition(windowId: string, pos: Position) {
  try {
    localStorage.setItem(STORAGE_PREFIX + windowId, JSON.stringify(pos));
  } catch {
    // ignore storage errors
  }
}

function AppTabDotIndicator() {
  const dispatch = useDispatch();

  const openWindows = useSelector((state: any) => state.session.openWindows);
  const openTabs = useSelector((state: any) => state.session.openTabs);
  const windowTabs = useSelector((state: any) => state.session.windowTabs);
  const activeTabs = useSelector((state: any) => state.session.activeTabs);
  const activeWindow = useSelector((state: any) => state.session.activeWindow);
  const activeTabId = useSelector((state: any) => state.session.activeTabId);

  const navRef = useRef<HTMLElement | null>(null);
  const [position, setPosition] = useState<Position | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    width: number;
    height: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const activeTabObj =
    activeTabId && activeTabId !== "launchpad" ? openTabs?.[activeTabId] : null;
  const isViewingBrowserTab = Boolean(
    activeTabObj &&
      (activeTabObj.type === "browser" ||
        openWindows?.[activeTabObj.window]?.type === "browser")
  );

  const targetWindowId = isViewingBrowserTab
    ? activeTabObj.window
    : activeWindow && activeWindow.id !== "launchpad"
      ? activeWindow.id
      : null;

  const positionStorageKey =
    (activeWindow && activeWindow.id !== "launchpad" ? activeWindow.id : null) ||
    targetWindowId;

  const tabIds = useMemo(() => {
    if (!targetWindowId) return [];
    return getSortedTabIdsForWindow(targetWindowId, windowTabs, openTabs);
  }, [targetWindowId, windowTabs, openTabs]);

  const activeIndex = useMemo(() => {
    if (!tabIds.length) return -1;
    return tabIds.indexOf(activeTabId);
  }, [tabIds, activeTabId]);

  const isVisible = Boolean(targetWindowId) && tabIds.length > 1;

  // Load saved position whenever the active window changes
  useEffect(() => {
    if (!positionStorageKey) {
      setPosition(null);
      return;
    }
    const saved = loadSavedPosition(positionStorageKey);
    if (!saved) {
      setPosition(null);
      return;
    }
    const rect = navRef.current?.getBoundingClientRect();
    const w = rect?.width || 120;
    const h = rect?.height || 36;
    setPosition(clampPosition(saved, w, h));
  }, [positionStorageKey]);

  // Keep custom position within viewport on resize
  useEffect(() => {
    if (!position) return;
    const handleResize = () => {
      const rect = navRef.current?.getBoundingClientRect();
      const w = rect?.width || 120;
      const h = rect?.height || 36;
      setPosition((prev) => (prev ? clampPosition(prev, w, h) : prev));
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [position !== null]);

  const selectTabById = useCallback(
    (tabId: string) => {
      const tab = openTabs?.[tabId];
      if (!tab) return;

      const isBrowserTab =
        tab.type === "browser" || openWindows?.[tab.window]?.type === "browser";

      if (isBrowserTab) {
        if (activeWindow && activeWindow.type !== "browser") {
          // Stay on current app window without jumping to browser window
          const _activeTabs = Object.assign({}, activeTabs);
          _activeTabs[tab.window] = tab.id;
          dispatch(sessionActions.setActiveTabs({ data: _activeTabs }));
          dispatch(sessionActions.setActiveBrowserWindowId({ data: tab.window }));
          if (tab.location === "external") {
            if (isElectron()) {
              (window as any).electronAPI.send("toMain", {
                action: "switch-to-external-tab",
                tabWindowId: tab.window,
                tabId: tab.id,
                type: tab.type,
              });
            }
          } else {
            dispatch(sessionActions.setActiveTab({ data: tab }));
          }
          return;
        }
        switchBrowserTab(tab, dispatch, openWindows, activeTabs, activeWindow?.id);
        return;
      }

      switchAppTab(tab, dispatch, openWindows, activeTabs, activeWindow?.id);
    },
    [openTabs, dispatch, openWindows, activeTabs, activeWindow]
  );

  const handleStep = useCallback(
    (delta: -1 | 1) => {
      if (tabIds.length <= 1) return;
      const baseIndex = activeIndex === -1 ? 0 : activeIndex;
      const nextIndex = (baseIndex + delta + tabIds.length) % tabIds.length;
      selectTabById(tabIds[nextIndex]);
    },
    [tabIds, activeIndex, selectTabById]
  );

  useEffect(() => {
    if (!isVisible) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditableElement(e.target)) return;

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        handleStep(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleStep(1);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    const handleFromMain = (_event: any, data: any) => {
      if (data?.action === "app-tab-step" && (data.delta === -1 || data.delta === 1)) {
        handleStep(data.delta);
      }
    };

    if (isElectron() && (window as any).electronAPI?.receive) {
      (window as any).electronAPI.receive("fromMain", handleFromMain);
    }

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (isElectron() && (window as any).electronAPI?.removeListener) {
        (window as any).electronAPI.removeListener("fromMain", handleFromMain);
      }
    };
  }, [isVisible, handleStep]);

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    const nav = navRef.current;
    if (!nav) return;

    const rect = nav.getBoundingClientRect();
    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: rect.left,
      originY: rect.top,
      width: rect.width,
      height: rect.height,
      moved: false,
    };
    suppressClickRef.current = false;
  };

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;

      const dx = e.clientX - drag.startClientX;
      const dy = e.clientY - drag.startClientY;

      if (!drag.moved) {
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
        drag.moved = true;
        suppressClickRef.current = true;
        setIsDragging(true);
      }

      const next = clampPosition(
        { x: drag.originX + dx, y: drag.originY + dy },
        drag.width,
        drag.height
      );
      setPosition(next);
    };

    const handlePointerUp = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;

      if (drag.moved && positionStorageKey) {
        const dx = e.clientX - drag.startClientX;
        const dy = e.clientY - drag.startClientY;
        const finalPos = clampPosition(
          { x: drag.originX + dx, y: drag.originY + dy },
          drag.width,
          drag.height
        );
        setPosition(finalPos);
        savePosition(positionStorageKey, finalPos);
      }

      dragStateRef.current = null;
      setIsDragging(false);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, [positionStorageKey]);

  const handleClickCapture = (e: React.MouseEvent) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressClickRef.current = false;
    }
  };

  if (!isVisible) return null;

  const style: React.CSSProperties | undefined = position
    ? { left: `${position.x}px`, top: `${position.y}px` }
    : undefined;

  const node = (
    <>
      {isDragging && <div className="app-tab-dot-drag-backdrop" />}
      <nav
        ref={navRef}
        className={`app-tab-dot-indicator${
          position ? " is-positioned" : ""
        }${isDragging ? " is-dragging" : ""}`}
        style={style}
        aria-label="App tabs"
        onPointerDown={handlePointerDown}
        onClickCapture={handleClickCapture}
      >
        <button
          type="button"
          className="app-tab-dot-nav-btn"
          aria-label="Previous tab"
          title="Previous tab"
          onClick={() => handleStep(-1)}
        >
          <ChevronLeft size={14} />
        </button>

        <div className="app-tab-dots-list">
          {tabIds.map((tabId, index) => {
            const tab = openTabs?.[tabId];
            const label =
              tab?.state?.title ||
              tab?.title ||
              tab?.state?.url ||
              `Tab ${index + 1}`;
            const isActive = index === activeIndex;
            return (
              <button
                key={tabId}
                type="button"
                className={`app-tab-dot${isActive ? " active" : ""}`}
                aria-label={label}
                aria-current={isActive ? "true" : undefined}
                title={label}
                onClick={() => selectTabById(tabId)}
              />
            );
          })}
        </div>

        <button
          type="button"
          className="app-tab-dot-nav-btn"
          aria-label="Next tab"
          title="Next tab"
          onClick={() => handleStep(1)}
        >
          <ChevronRight size={14} />
        </button>
      </nav>
    </>
  );

  return node;
}

export default AppTabDotIndicator;
