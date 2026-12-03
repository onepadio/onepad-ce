import React, { useEffect, useMemo, useRef, useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import isElectron from "is-electron";
import clsx from "clsx";
import { Container, Row, Col, ListGroup, ListGroupItem } from "reactstrap";
import {
  PlusCircle,
  XCircleFill,
  Speedometer,
  Pencil,
  Trash,
  Check,
} from "react-bootstrap-icons";

import { sessionActions } from "../../store/session-slice";
import { windowActions } from "../../store/window-slice";
import { closeTab } from "../../util/tabs";
import { ensureSpaceBrowser } from "../../util/browser";
import {
  syncBrowserWindowsIfNeeded,
  DEFAULT_SPACE_BROWSER_HOME_URL,
  getSpaceBrowserWindowId,
} from "../../util/browserWindows";
import {
  getSortedTabIdsForWindow,
  switchBrowserTab,
  truncateTabTitle,
} from "../../util/browserTabGroups";
import { windowServiceActions } from "../../store/window-service-slice";
import {
  requestSidebarAutoHide,
  isNodeInAppsMenu,
} from "../../util/sidebarChrome";
import { formatRelativeTime } from "../../util/time";
import {
  ALL_LABELS_FILTER,
  NO_LABEL_FILTER,
  LABEL_COLORS,
  loadLabels,
  createLabel,
  updateLabel,
  deleteLabel,
  setTabLabel,
  getLabelById,
  type TabLabel,
} from "../../util/tabLabels";
import LabelFilterDropdown from "./LabelFilterDropdown";

import "./VerticalTabBar.css";
import "./BrowserVerticalTabBar.css";

type ContextMenuState = {
  x: number;
  y: number;
  tabId: string;
};

type LabelEditorState = {
  mode: "create" | "edit";
  labelId?: string;
  name: string;
  color: string;
  /** When creating from a tab context menu, assign to this tab after save */
  assignToTabId?: string;
};

function BrowserVerticalTabBar() {
  const dispatch = useDispatch();

  const isExternalWindowMode = useSelector(
    (state: any) => state.settings.isExternalWindowMode
  );
  const openWindows = useSelector((state: any) => state.session.openWindows);
  const browserWindows = useSelector(
    (state: any) => state.session.browserWindows
  );
  const openTabs = useSelector((state: any) => state.session.openTabs);
  const windowTabs = useSelector((state: any) => state.session.windowTabs);
  const activeTabs = useSelector((state: any) => state.session.activeTabs);
  const activeWindow = useSelector((state: any) => state.session.activeWindow);
  const activeTabId = useSelector((state: any) => state.session.activeTabId);
  const items = useSelector((state: any) => state.workspace.items);
  const isLocal = useSelector((state: any) => state.workspace.isLocal);
  const workspace = useSelector(
    (state: any) => state.workspace.selectedWorkspace
  );
  const desktop = useSelector(
    (state: any) => state.workspace.selectedDesktop
  );
  const showSidebar = useSelector((state: any) => state.window.showSidebar);
  const sidebarPinned = useSelector(
    (state: any) => !!state.window.sidebarPinned
  );
  const newTabUrl = useSelector((state: any) => state.browser.newTabUrl);

  const [labelFilter, setLabelFilter] = useState<string>(ALL_LABELS_FILTER);
  const [labels, setLabels] = useState<TabLabel[]>([]);
  const [hoveredTabId, setHoveredTabId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(
    null
  );
  const [labelEditor, setLabelEditor] = useState<LabelEditorState | null>(
    null
  );
  const showSidebarTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const contextMenuRef = useRef<ContextMenuState | null>(null);
  const labelEditorRef = useRef<LabelEditorState | null>(null);
  const SHOW_SIDEBAR_HOVER_DELAY_MS = 150;

  contextMenuRef.current = contextMenu;
  labelEditorRef.current = labelEditor;

  const homePage = newTabUrl || DEFAULT_SPACE_BROWSER_HOME_URL;
  const mainWindowId = workspace?.id
    ? getSpaceBrowserWindowId(workspace.id)
    : null;

  useEffect(() => {
    setLabels(loadLabels(workspace?.id));
    setLabelFilter(ALL_LABELS_FILTER);
  }, [workspace?.id]);

  useEffect(() => {
    // Ensure Main exists quietly when the sidebar is used
    if (workspace?.id && desktop?.id && mainWindowId && !openWindows[mainWindowId]) {
      ensureSpaceBrowser({
        workspace,
        desktop,
        openWindows,
        windowTabs,
        items: items || [],
        isLocal,
        dispatch,
        homeUrl: homePage,
        focus: false,
      });
    }
  }, [workspace?.id, desktop?.id, mainWindowId]);

  const mainTabIds = useMemo(() => {
    if (!mainWindowId) return [];
    return getSortedTabIdsForWindow(mainWindowId, windowTabs, openTabs);
  }, [mainWindowId, windowTabs, openTabs]);

  const filteredTabIds = useMemo(() => {
    if (labelFilter === ALL_LABELS_FILTER) return mainTabIds;
    if (labelFilter === NO_LABEL_FILTER) {
      return mainTabIds.filter((id) => !openTabs[id]?.labelId);
    }
    return mainTabIds.filter((id) => openTabs[id]?.labelId === labelFilter);
  }, [labelFilter, mainTabIds, openTabs]);

  const noLabelCount = mainTabIds.filter((id) => !openTabs[id]?.labelId).length;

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

  useEffect(() => {
    syncBrowserWindowsIfNeeded(
      browserWindows,
      openWindows,
      windowTabs,
      dispatch
    );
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
        setContextMenu(null);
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

  useEffect(() => {
    if (!contextMenu) return;
    const close = (event: MouseEvent) => {
      const target = event.target;
      if (target instanceof Element) {
        if (
          target.closest(
            ".tab-label-context-menu, .tab-label-editor, .tab-label-editor-backdrop"
          )
        ) {
          return;
        }
      }
      setContextMenu(null);
    };
    // Use mousedown so selecting a menu item still works; ignore the opening right-click.
    window.addEventListener("mousedown", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [contextMenu]);

  function isNodeInLabelUi(node: EventTarget | null): boolean {
    if (!(node instanceof Element)) return false;
    return !!node.closest(
      ".tab-label-context-menu, .tab-label-editor, .tab-label-editor-backdrop, .label-filter-dropdown"
    );
  }

  const labelCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    labels.forEach((label) => {
      counts[label.id] = mainTabIds.filter(
        (id) => openTabs[id]?.labelId === label.id
      ).length;
    });
    return counts;
  }, [labels, mainTabIds, openTabs]);

  function closeTabSidebar(e?: React.MouseEvent) {
    // Pinned via AddressBar — stay open until user unpins.
    if (sidebarPinned) {
      return;
    }
    // Keep sidebar open while picking/editing a label (menu is outside the bar).
    if (contextMenuRef.current || labelEditorRef.current) {
      return;
    }
    if (e && isNodeInAppsMenu(e.relatedTarget)) {
      return;
    }
    if (e && isNodeInLabelUi(e.relatedTarget)) {
      return;
    }
    dispatch(windowActions.hideSidebar({}));
    requestSidebarAutoHide();
  }

  function handleSwitchTab(tab: any) {
    if (activeWindow && activeWindow.type !== "browser") {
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

  function handleNewTab(e?: React.MouseEvent) {
    e?.stopPropagation();
    if (!workspace?.id || !desktop?.id) return;

    const windowId =
      ensureSpaceBrowser({
        workspace,
        desktop,
        openWindows,
        windowTabs,
        items: items || [],
        isLocal,
        dispatch,
        homeUrl: homePage,
        focus: false,
      }) || mainWindowId;

    if (!windowId) return;

    // Create tab in Main without switching away from the active app
    dispatch(
      windowServiceActions.openNewTab({
        windowId,
        url: homePage,
        activate: false,
      })
    );
  }

  function tabIcon(tab: any) {
    return tab?.state?.icon || "";
  }

  function openTabContextMenu(e: React.MouseEvent, tabId: string) {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ x: e.clientX, y: e.clientY, tabId });
  }

  function applyLabelToTab(tabId: string, labelId: string | null) {
    setTabLabel(tabId, labelId, dispatch, openTabs);
    setContextMenu(null);
  }

  function openCreateLabel(assignToTabId?: string) {
    setContextMenu(null);
    setLabelEditor({
      mode: "create",
      name: "",
      color: LABEL_COLORS[0],
      assignToTabId,
    });
  }

  function openEditLabel(label: TabLabel) {
    setContextMenu(null);
    setLabelEditor({
      mode: "edit",
      labelId: label.id,
      name: label.name,
      color: label.color,
    });
  }

  function commitLabelEditor() {
    if (!labelEditor || !workspace?.id) {
      setLabelEditor(null);
      return;
    }
    const trimmed = labelEditor.name.trim();
    if (!trimmed) {
      setLabelEditor(null);
      return;
    }

    if (labelEditor.mode === "create") {
      const next = createLabel(
        workspace.id,
        trimmed,
        labelEditor.color,
        labels
      );
      setLabels(next);
      const created = next[next.length - 1];
      if (labelEditor.assignToTabId && created) {
        setTabLabel(labelEditor.assignToTabId, created.id, dispatch, openTabs);
      }
    } else if (labelEditor.labelId) {
      setLabels(
        updateLabel(
          workspace.id,
          labelEditor.labelId,
          { name: trimmed, color: labelEditor.color },
          labels
        )
      );
    }
    setLabelEditor(null);
  }

  function handleDeleteLabel(labelId: string) {
    if (!workspace?.id) return;
    setLabels(deleteLabel(workspace.id, labelId, dispatch, openTabs, labels));
    if (labelFilter === labelId) {
      setLabelFilter(ALL_LABELS_FILTER);
    }
    setLabelEditor(null);
    setContextMenu(null);
  }

  function renderFlatTabRow(tab: any) {
    if (!tab) return null;

    const isActive = tab.id === activeTabId;
    const showClose = hoveredTabId === tab.id || isActive;
    const title = truncateTabTitle(tab);
    const icon = tabIcon(tab);
    const timeMeta = formatRelativeTime(tab.lastAccessed);
    const label = getLabelById(labels, tab.labelId);

    return (
      <ListGroupItem
        key={tab.id}
        id={"tabItem" + tab.id}
        className="browser-tab-list-item"
      >
        <div
          className={clsx("col-12 vertical-tab-item", isActive && "active")}
          onMouseEnter={() => setHoveredTabId(tab.id)}
          onMouseLeave={() => setHoveredTabId(null)}
          onContextMenu={(e) => openTabContextMenu(e, tab.id)}
        >
          <Container fluid>
            <Row>
              <Col
                xs={2}
                className="align-self-center tab-item-col"
                onClick={() => handleSwitchTab(tab)}
              >
                <div className="appicon d-flex justify-content-center align-items-center">
                  {label ? (
                    <span
                      className="tab-label-dot"
                      style={{ backgroundColor: label.color }}
                      title={label.name}
                    />
                  ) : null}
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
                    <span
                      className="tab-title w-100"
                      title={tab.state?.title || tab.state?.url}
                    >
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

  const contextTab = contextMenu ? openTabs[contextMenu.tabId] : null;

  return (
    <>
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

      {!sidebarPinned ? (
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
      ) : null}
      <div
        id="vertical-tab-bar"
        className="d-flex justify-content-start vertical-tabbar bg-dark w-100"
        onMouseLeave={(e) => closeTabSidebar(e)}
      >
        <div className="tabs-menu-container">
          <div className="browser-group-selector-bar">
            <LabelFilterDropdown
              value={labelFilter}
              labels={labels}
              allCount={mainTabIds.length}
              noLabelCount={noLabelCount}
              labelCounts={labelCounts}
              onChange={setLabelFilter}
            />
            <button
              type="button"
              className="browser-group-new-btn"
              title="New label"
              aria-label="New label"
              onClick={() => openCreateLabel()}
            >
              <PlusCircle size={16} />
            </button>
          </div>

          <ListGroup className="w-100 bg-dark tabs-menu-scrollable browser-groups-list">
            <div className="browser-tab-group">
              {filteredTabIds.length === 0 ? (
                <div className="browser-tab-empty px-3 py-3 text-white-50 small">
                  {mainTabIds.length === 0
                    ? "No tabs open"
                    : "No tabs with this label"}
                </div>
              ) : (
                filteredTabIds.map((tabId) =>
                  renderFlatTabRow(openTabs[tabId])
                )
              )}
              <ListGroupItem className="browser-tab-list-item browser-tab-add-item">
                <div
                  className="col-12 vertical-tab-item browser-tab-add-row"
                  onClick={(e) => handleNewTab(e)}
                >
                  <div className="d-flex align-items-center justify-content-start w-100 px-1">
                    <PlusCircle size={14} color="white" className="mr-2" />
                    <span className="tab-title">New Tab</span>
                  </div>
                </div>
              </ListGroupItem>
            </div>
          </ListGroup>
        </div>
      </div>

      {contextMenu && contextTab ? (
        <div
          className="tab-label-context-menu"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="tab-label-context-title">Set label</div>
          <button
            type="button"
            className={clsx(
              "tab-label-context-item",
              !contextTab.labelId && "is-active"
            )}
            onClick={() => applyLabelToTab(contextMenu.tabId, null)}
          >
            <span className="tab-label-dot tab-label-dot-empty" />
            No label
          </button>
          {labels.map((label) => (
            <div key={label.id} className="tab-label-context-row">
              <button
                type="button"
                className={clsx(
                  "tab-label-context-item",
                  contextTab.labelId === label.id && "is-active"
                )}
                onClick={() => applyLabelToTab(contextMenu.tabId, label.id)}
              >
                <span
                  className="tab-label-dot"
                  style={{ backgroundColor: label.color }}
                />
                {label.name}
              </button>
              <button
                type="button"
                className="tab-label-context-icon-btn"
                title="Edit label"
                onClick={() => openEditLabel(label)}
              >
                <Pencil size={12} />
              </button>
            </div>
          ))}
          <div className="tab-label-context-divider" />
          <button
            type="button"
            className="tab-label-context-item"
            onClick={() => openCreateLabel(contextMenu.tabId)}
          >
            <PlusCircle size={14} />
            Create label…
          </button>
        </div>
      ) : null}

      {labelEditor ? (
        <div
          className="tab-label-editor-backdrop"
          onClick={() => setLabelEditor(null)}
        >
          <div
            className="tab-label-editor"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="tab-label-editor-title">
              {labelEditor.mode === "create" ? "New label" : "Edit label"}
            </div>
            <input
              className="tab-label-editor-input"
              type="text"
              value={labelEditor.name}
              placeholder="Label name"
              autoFocus
              onChange={(e) =>
                setLabelEditor({ ...labelEditor, name: e.target.value })
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commitLabelEditor();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  setLabelEditor(null);
                }
              }}
            />
            <div className="tab-label-color-row">
              {LABEL_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={clsx(
                    "tab-label-color-swatch",
                    labelEditor.color === color && "is-selected"
                  )}
                  style={{ backgroundColor: color }}
                  onClick={() =>
                    setLabelEditor({ ...labelEditor, color })
                  }
                  aria-label={`Color ${color}`}
                />
              ))}
            </div>
            <div className="tab-label-editor-actions">
              {labelEditor.mode === "edit" && labelEditor.labelId ? (
                <button
                  type="button"
                  className="tab-label-editor-danger"
                  onClick={() => handleDeleteLabel(labelEditor.labelId!)}
                >
                  <Trash size={14} />
                  Delete
                </button>
              ) : (
                <span />
              )}
              <div className="tab-label-editor-actions-right">
                <button
                  type="button"
                  className="tab-label-editor-secondary"
                  onClick={() => setLabelEditor(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="tab-label-editor-primary"
                  onClick={commitLabelEditor}
                >
                  <Check size={14} />
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

export default BrowserVerticalTabBar;
