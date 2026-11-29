import React, { useEffect, useRef, useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import isElectron from "is-electron";
import clsx from "clsx";
import { Container, Row, Col, ListGroup, ListGroupItem } from "reactstrap";
import {
  PlusCircle,
  XCircleFill,
  ChevronRight,
  ChevronDown,
  Speedometer,
  Pencil,
  Check,
} from "react-bootstrap-icons";

import { sessionActions } from "../../store/session-slice";
import { windowActions } from "../../store/window-slice";
import { closeTab, newTabForActiveWindow } from "../../util/tabs";
import { createBrowserGroup } from "../../util/browser";
import { closeWindow } from "../../services/window";
import { syncBrowserWindowsIfNeeded, getSameSpaceBrowserWindowIds, resolveBrowserWindowId } from "../../util/browserWindows";
import {
  buildGroups,
  switchBrowserTab,
  truncateTabTitle,
  type TabGroup,
} from "../../util/browserTabGroups";
import {
  requestSidebarAutoHide,
  isNodeInAppsMenu,
} from "../../util/sidebarChrome";
import { formatRelativeTime } from "../../util/time";

import "./VerticalTabBar.css";
import "./BrowserVerticalTabBar.css";

function BrowserVerticalTabBar() {
  const dispatch = useDispatch();

  const isExternalWindowMode = useSelector((state: any) => state.settings.isExternalWindowMode);
  const openWindows = useSelector((state: any) => state.session.openWindows);
  const browserWindows = useSelector((state: any) => state.session.browserWindows);
  const openTabs = useSelector((state: any) => state.session.openTabs);
  const windowTabs = useSelector((state: any) => state.session.windowTabs);
  const activeTabs = useSelector((state: any) => state.session.activeTabs);
  const activeWindow = useSelector((state: any) => state.session.activeWindow);
  const activeTabId = useSelector((state: any) => state.session.activeTabId);
  const activeBrowserWindowId = useSelector((state: any) => state.session.activeBrowserWindowId);
  const items = useSelector((state: any) => state.workspace.items);
  const isLocal = useSelector((state: any) => state.workspace.isLocal);
  const workspace = useSelector((state: any) => state.workspace.selectedWorkspace);
  const desktop = useSelector((state: any) => state.workspace.selectedDesktop);
  const showSidebar = useSelector((state: any) => state.window.showSidebar);
  const newTabUrl = useSelector((state: any) => state.browser.newTabUrl);

  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [hoveredTabId, setHoveredTabId] = useState<string | null>(null);
  const [isRenamingGroup, setIsRenamingGroup] = useState(false);
  const [renameDraft, setRenameDraft] = useState("");
  const [groupNames, setGroupNames] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem("browser-group-names");
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const renameInputRef = useRef<HTMLInputElement | null>(null);
  const showSidebarTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const SHOW_SIDEBAR_HOVER_DELAY_MS = 150;

  const groups = buildGroups(
    openWindows,
    browserWindows,
    windowTabs,
    openTabs,
    workspace?.id
  );
  const homePage = newTabUrl || "https://www.google.com/";

  useEffect(() => {
    if (groups.length === 0) {
      setSelectedGroupId(null);
      return;
    }
    if (activeBrowserWindowId && groups.some((g) => g.windowId === activeBrowserWindowId)) {
      setSelectedGroupId(activeBrowserWindowId);
      return;
    }
    setSelectedGroupId((prev) => {
      if (prev && groups.some((g) => g.windowId === prev)) return prev;
      return groups[0].windowId;
    });
  }, [activeBrowserWindowId, groups.length, groups.map((g) => g.windowId).join(",")]);

  const selectedGroup =
    groups.find((g) => g.windowId === selectedGroupId) || groups[0] || null;

  function clearShowSidebarTimer() {
    if (showSidebarTimerRef.current) {
      clearTimeout(showSidebarTimerRef.current);
      showSidebarTimerRef.current = null;
    }
  }

  function scheduleShowSidebar() {
    clearShowSidebarTimer();
    showSidebarTimerRef.current = setTimeout(() => {
      showSidebarTimerRef.current = null;
      dispatch(windowActions.showSideBar({}));
    }, SHOW_SIDEBAR_HOVER_DELAY_MS);
  }

  // Repair browserWindows registry when legacy windows exist but are not registered
  useEffect(() => {
    syncBrowserWindowsIfNeeded(browserWindows, openWindows, windowTabs, dispatch);
  }, [browserWindows, openWindows, windowTabs, dispatch]);

  useEffect(() => {
    return () => clearShowSidebarTimer();
  }, []);

  useEffect(() => {
    const container = document.getElementById("vertical-tab-bar");
    const overlay = document.getElementById("vertical-tab-bar-overlay");
    if (container != null) {
      if (showSidebar) {
        container.classList.add("vertical-tab-bar-open");
      } else {
        container.classList.remove("vertical-tab-bar-open");
        setHoveredTabId(null);
      }
    }
    if (overlay != null) {
      if (showSidebar) {
        overlay.classList.add("open");
      } else {
        overlay.classList.remove("open");
      }
    }
  }, [showSidebar]);

  function closeTabSidebar(e?: React.MouseEvent) {
    if (e && isNodeInAppsMenu(e.relatedTarget)) {
      return;
    }
    dispatch(windowActions.hideSidebar({}));
    requestSidebarAutoHide();
  }

  function toggleGroupCollapsed(windowId: string, e: React.MouseEvent) {
    e.stopPropagation();
    setCollapsedGroups((prev) => ({
      ...prev,
      [windowId]: !prev[windowId],
    }));
  }

  function isGroupCollapsed(windowId: string, childCount: number) {
    if (childCount === 0) return false;
    if (collapsedGroups[windowId] !== undefined) {
      return collapsedGroups[windowId];
    }
    // Default: expand the active group, collapse others that have children
    return activeWindow?.id !== windowId;
  }

  function handleSwitchTab(tab: any) {
    if (activeWindow && activeWindow.type !== "browser") {
      // Show the browser tab's webview without jumping to the browser window
      const _activeTabs = Object.assign({}, activeTabs);
      _activeTabs[tab.window] = tab.id;
      dispatch(sessionActions.setActiveTabs({ data: _activeTabs }));
      dispatch(sessionActions.setActiveBrowserWindowId({ data: tab.window }));

      if (tab.location === "external") {
        if (isElectron()) {
          // @ts-expect-error
          window.electronAPI.send("toMain", {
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
  }

  function handleCloseChildTab(tab: any, e: React.MouseEvent) {
    e.stopPropagation();
    closeTab(
      tab,
      dispatch,
      openTabs,
      windowTabs,
      openWindows,
      browserWindows,
      activeWindow?.id,
      activeTabId,
      activeTabs,
      desktop,
      isExternalWindowMode,
      sessionActions,
      undefined
    );
  }

  function handleCloseGroup(windowId: string, e: React.MouseEvent) {
    e.stopPropagation();
    const closedWorkspace = openWindows[windowId]?.workspace;
    const remaining = (browserWindows || [])
      .map(resolveBrowserWindowId)
      .filter((id: string | null | undefined): id is string => id != null && id !== windowId);
    const sameSpace = getSameSpaceBrowserWindowIds(
      browserWindows,
      openWindows,
      closedWorkspace,
      windowId
    );

    if (sameSpace.length > 0) {
      const nextId = sameSpace.at(-1);
      if (nextId && openWindows[nextId]) {
        dispatch(sessionActions.setActiveWindow({ data: openWindows[nextId] }));
        dispatch(sessionActions.setActiveBrowserWindowId({ data: nextId }));
      }
    } else {
      dispatch(
        sessionActions.getBackToLaunchPad({
          data: { desktopId: desktop.id },
        })
      );
    }

    dispatch(sessionActions.setBrowserWindows({ data: remaining }));
    closeWindow(
      dispatch,
      sessionActions,
      windowId,
      openWindows,
      openTabs,
      activeTabs,
      windowTabs,
      desktop,
      isExternalWindowMode
    );
  }

  function handleNewGroup() {
    createBrowserGroup(
      openWindows,
      items,
      isLocal,
      desktop,
      workspace,
      dispatch,
      homePage,
      (browserWindows || []).length
    );
  }

  function handleNewTabInWindow(windowId: string, e?: React.MouseEvent) {
    e?.stopPropagation();
    const targetWindow = openWindows[windowId];
    if (!targetWindow) return;
    newTabForActiveWindow(
      dispatch,
      workspace,
      desktop,
      windowTabs,
      openTabs,
      activeTabs,
      targetWindow
    );
  }

  function handleMouseOver(tabId: string) {
    setHoveredTabId(tabId);
  }

  function handleMouseOut() {
    setHoveredTabId(null);
  }

  function tabIcon(tab: any) {
    return tab?.state?.icon || "";
  }

  function renderTabRow(
    tab: any,
    options: {
      isParent: boolean;
      windowId: string;
      childCount?: number;
      collapsed?: boolean;
      isFirstChild?: boolean;
      isLastChild?: boolean;
    }
  ) {
    if (!tab) return null;

    const isActive = tab.id === activeTabId;
    const showClose = hoveredTabId === tab.id || isActive;
    const title = truncateTabTitle(tab);
    const icon = tabIcon(tab);
    const timeMeta = formatRelativeTime(tab.lastAccessed);

    const row = (
      <div
        className={clsx(
          "col-12 vertical-tab-item",
          options.isParent ? "browser-group-parent" : "browser-group-child",
          isActive && "active"
        )}
        onMouseEnter={() => handleMouseOver(tab.id)}
        onMouseLeave={handleMouseOut}
      >
        <Container fluid>
          <Row>
            {options.isParent && (options.childCount || 0) > 0 ? (
              <Col
                xs={1}
                className="align-self-center tab-item-col browser-tab-chevron-col"
                onClick={(e) => toggleGroupCollapsed(options.windowId, e)}
              >
                {options.collapsed ? (
                  <ChevronRight size={12} color="gray" />
                ) : (
                  <ChevronDown size={12} color="gray" />
                )}
              </Col>
            ) : options.isParent ? (
              <Col xs={1} className="align-self-center tab-item-col browser-tab-chevron-col" />
            ) : null}

            <Col
              xs={options.isParent ? 1 : 2}
              className="align-self-center tab-item-col"
              onClick={() => handleSwitchTab(tab)}
            >
              <div className="appicon d-flex justify-content-center">
                <img width={16} className="launch-icon" src={icon} alt="" />
              </div>
            </Col>

            <Col
              xs={8}
              className="align-self-center tab-item-col"
              onClick={() => handleSwitchTab(tab)}
            >
              <div className="d-flex flex-column w-100 justify-content-start tab-title-block">
                <div className="d-flex w-100 justify-content-start align-items-center">
                  <span className="tab-title w-100" title={tab.state?.title || tab.state?.url}>
                    {title}
                  </span>
                  {tab.sleeping && !showClose && (
                    <Speedometer size={14} color="gray" className="ml-1" />
                  )}
                </div>
                {timeMeta ? (
                  <span className="tab-time-meta">{timeMeta}</span>
                ) : null}
              </div>
            </Col>

            <Col xs={2} className="align-self-center tab-item-col">
              <div
                className={clsx(
                  "d-flex justify-content-end mr-2",
                  !showClose && "d-none"
                )}
              >
                <XCircleFill
                  size={14}
                  color="gray"
                  onClick={(e) =>
                    options.isParent
                      ? handleCloseGroup(options.windowId, e)
                      : handleCloseChildTab(tab, e)
                  }
                />
              </div>
            </Col>
          </Row>
        </Container>
      </div>
    );

    if (options.isParent) {
      return (
        <ListGroupItem
          key={tab.id}
          id={"tabItem" + tab.id}
          className="browser-tab-list-item browser-tab-parent"
        >
          {row}
        </ListGroupItem>
      );
    }

    return (
      <ListGroupItem
        key={tab.id}
        id={"tabItem" + tab.id}
        className={clsx(
          "browser-tab-list-item",
          "browser-tab-child-item",
          options.isFirstChild && "browser-tab-child-first",
          options.isLastChild && "browser-tab-child-last"
        )}
      >
        <div className="browser-tree-branch" aria-hidden="true" />
        {row}
      </ListGroupItem>
    );
  }

  function renderFlatTabRow(tab: any) {
    if (!tab) return null;

    const isActive = tab.id === activeTabId;
    const showClose = hoveredTabId === tab.id || isActive;
    const title = truncateTabTitle(tab);
    const icon = tabIcon(tab);
    const timeMeta = formatRelativeTime(tab.lastAccessed);

    return (
      <ListGroupItem
        key={tab.id}
        id={"tabItem" + tab.id}
        className="browser-tab-list-item"
      >
        <div
          className={clsx(
            "col-12 vertical-tab-item",
            isActive && "active"
          )}
          onMouseEnter={() => handleMouseOver(tab.id)}
          onMouseLeave={handleMouseOut}
        >
          <Container fluid>
            <Row>
              <Col
                xs={2}
                className="align-self-center tab-item-col"
                onClick={() => handleSwitchTab(tab)}
              >
                <div className="appicon d-flex justify-content-center">
                  <img width={16} className="launch-icon" src={icon} alt="" />
                </div>
              </Col>

              <Col
                xs={8}
                className="align-self-center tab-item-col"
                onClick={() => handleSwitchTab(tab)}
              >
                <div className="d-flex flex-column w-100 justify-content-start tab-title-block">
                  <div className="d-flex w-100 justify-content-start align-items-center">
                    <span className="tab-title w-100" title={tab.state?.title || tab.state?.url}>
                      {title}
                    </span>
                    {tab.sleeping && !showClose && (
                      <Speedometer size={14} color="gray" className="ml-1" />
                    )}
                  </div>
                  {timeMeta ? (
                    <span className="tab-time-meta">{timeMeta}</span>
                  ) : null}
                </div>
              </Col>

              <Col xs={2} className="align-self-center tab-item-col">
                <div
                  className={clsx(
                    "d-flex justify-content-end mr-2",
                    !showClose && "d-none"
                  )}
                >
                  <XCircleFill
                    size={14}
                    color="gray"
                    onClick={(e) => handleCloseChildTab(tab, e)}
                  />
                </div>
              </Col>
            </Row>
          </Container>
        </div>
      </ListGroupItem>
    );
  }

  function renderGroup(group: TabGroup) {
    const allTabIds = [
      ...(group.parentTabId ? [group.parentTabId] : []),
      ...group.childTabIds,
    ];

    return (
      <div key={group.windowId} className="browser-tab-group">
        {allTabIds.map((tabId) => renderFlatTabRow(openTabs[tabId]))}
        <ListGroupItem
          key={`new-tab-${group.windowId}`}
          className="browser-tab-list-item browser-tab-add-item"
        >
          <div
            className="col-12 vertical-tab-item browser-tab-add-row"
            onClick={(e) => handleNewTabInWindow(group.windowId, e)}
          >
            <div className="d-flex align-items-center justify-content-start w-100 px-1">
              <PlusCircle size={14} color="white" className="mr-2" />
              <span className="tab-title">New Tab</span>
            </div>
          </div>
        </ListGroupItem>
      </div>
    );
  }

  function getGroupBaseName(group: TabGroup, index: number) {
    const custom =
      openWindows?.[group.windowId]?.groupName ||
      groupNames[group.windowId] ||
      "";
    if (custom.trim()) return custom.trim();
    const parentTab = group.parentTabId ? openTabs[group.parentTabId] : null;
    return parentTab ? truncateTabTitle(parentTab, 20) : `Group ${index + 1}`;
  }

  function getGroupLabel(group: TabGroup, index: number) {
    const count = 1 + group.childTabIds.length;
    return `${getGroupBaseName(group, index)} (${count})`;
  }

  function startRenamingGroup() {
    if (!selectedGroup) return;
    const idx = groups.findIndex((g) => g.windowId === selectedGroup.windowId);
    setRenameDraft(getGroupBaseName(selectedGroup, idx >= 0 ? idx : 0));
    setIsRenamingGroup(true);
    setTimeout(() => {
      renameInputRef.current?.focus();
      renameInputRef.current?.select();
    }, 0);
  }

  function commitRenameGroup() {
    if (!selectedGroup) {
      setIsRenamingGroup(false);
      return;
    }
    const trimmed = renameDraft.trim();
    const windowId = selectedGroup.windowId;

    const nextNames = { ...groupNames };
    if (trimmed) {
      nextNames[windowId] = trimmed;
    } else {
      delete nextNames[windowId];
    }
    setGroupNames(nextNames);
    try {
      localStorage.setItem("browser-group-names", JSON.stringify(nextNames));
    } catch {
      // ignore storage errors
    }

    if (openWindows?.[windowId]) {
      const nextWindows = {
        ...openWindows,
        [windowId]: {
          ...openWindows[windowId],
          groupName: trimmed || undefined,
        },
      };
      dispatch(sessionActions.setOpenWindows({ data: nextWindows }));
    }

    setIsRenamingGroup(false);
  }

  function cancelRenameGroup() {
    setIsRenamingGroup(false);
  }

  return (
    <>
      {/* Trigger zone — only when tab bar is hidden */}
      {!showSidebar && (
        <div
          id="vertical-tab-bar-trigger"
          className="vertical-tab-bar-trigger-zone"
          onMouseEnter={scheduleShowSidebar}
          onMouseLeave={clearShowSidebarTimer}
          onClick={() => {
            clearShowSidebarTimer();
            dispatch(windowActions.showSideBar({}));
          }}
          title="Show tabs"
        >
          <div className="vertical-tab-bar-trigger-indicator" />
        </div>
      )}

      <div
        className={clsx(
          "!m-0 fixed inset-0",
          "items-end justify-end",
          "vertical-tab-bar-overlay",
          "flex"
        )}
        id="vertical-tab-bar-overlay"
        onClick={() => {
          dispatch(windowActions.hideSidebar({}));
          requestSidebarAutoHide();
        }}
      />
      <div
        id="vertical-tab-bar"
        className="d-flex justify-content-start vertical-tabbar bg-dark w-100"
        onMouseLeave={(e) => closeTabSidebar(e)}
      >
        <div className="tabs-menu-container">
          <div className="browser-group-selector-bar">
            {groups.length > 0 ? (
              isRenamingGroup ? (
                <>
                  <input
                    ref={renameInputRef}
                    type="text"
                    className="browser-group-rename-input"
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        commitRenameGroup();
                      } else if (e.key === "Escape") {
                        e.preventDefault();
                        cancelRenameGroup();
                      }
                    }}
                    onBlur={commitRenameGroup}
                    placeholder="Group name"
                    aria-label="Rename tab group"
                  />
                  <button
                    type="button"
                    className="browser-group-new-btn"
                    title="Save group name"
                    aria-label="Save group name"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={commitRenameGroup}
                  >
                    <Check size={16} />
                  </button>
                </>
              ) : (
                <>
                  <select
                    className="browser-group-select"
                    aria-label="Select tab group"
                    value={selectedGroup?.windowId || ""}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedGroupId(nextId);
                      dispatch(sessionActions.setActiveBrowserWindowId({ data: nextId }));

                      const currentTab = activeTabId ? openTabs?.[activeTabId] : null;
                      const isBrowserTabActive =
                        currentTab &&
                        (currentTab.type === "browser" ||
                          openWindows?.[currentTab.window]?.type === "browser");

                      if (isBrowserTabActive) {
                        const nextGroup = groups.find((g) => g.windowId === nextId);
                        const rememberedId = activeTabs?.[nextId];
                        const targetTabId =
                          (rememberedId && openTabs?.[rememberedId] ? rememberedId : null) ||
                          nextGroup?.parentTabId ||
                          nextGroup?.childTabIds?.[0];
                        const targetTab = targetTabId ? openTabs?.[targetTabId] : null;
                        if (targetTab) {
                          handleSwitchTab(targetTab);
                        }
                      }
                    }}
                  >
                    {groups.map((group, idx) => (
                      <option key={group.windowId} value={group.windowId}>
                        {getGroupLabel(group, idx)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="browser-group-new-btn"
                    title="Rename tab group"
                    aria-label="Rename tab group"
                    onClick={startRenamingGroup}
                  >
                    <Pencil size={13} />
                  </button>
                </>
              )
            ) : (
              <span className="text-white-50 small flex-grow-1 px-1">
                No tab groups
              </span>
            )}
            <button
              type="button"
              className="browser-group-new-btn"
              title="New Tab Group"
              aria-label="New Tab Group"
              onClick={() => handleNewGroup()}
            >
              <PlusCircle size={16} />
            </button>
          </div>
          <ListGroup className="w-100 bg-dark tabs-menu-scrollable browser-groups-list">
            {selectedGroup ? renderGroup(selectedGroup) : null}
          </ListGroup>
        </div>
      </div>
    </>
  );
}

export default BrowserVerticalTabBar;
