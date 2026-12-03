import { useEffect, useState, useRef, useCallback } from "react";
import { useSelector, useDispatch } from "react-redux";
import log from "loglevel";

import { modalActions } from "../../store/modal-slice";
import { workspaceActions } from "../../store/workspace-slice";
import { chatAssistantActions } from "../../store/chat-assistant-slice";
import { appActions } from "../../store/app-slice";

import LaunchPadLocal from "../../components/LaunchPadLocal/LaunchPadLocal";

import "./Desktop.css";
import DateTime from "../DateTime/DateTime";
import SearchBar from "../SearchBar/SearchBar";
import DesktopMenu from "../DesktopMenu/DesktopMenu";
import { Button } from "reactstrap";
import { Robot } from "react-bootstrap-icons";

import Widget from "./Widget";
import LaunchPadBody from "../LaunchPadLocal/LaunchPadBody";
import Desktop3DChrome from "../LaunchPad3D/Desktop3DChrome";
import VideoBackgroundControls from "../VideoBackground/VideoBackgroundControls";
import { aiAppsActions } from "renderer/store/ai-slice";
import Pages from "../Pages/Pages";
import AppsOverlayMenu from "../NavBarApps/AppsOverlayMenu";
import BrowserTabSwitcher from "../NavBarApps/BrowserTabSwitcher";
import AppTabSwitcher from "../NavBarApps/AppTabSwitcher";
import BuiltinAppsSwitcher from "../NavBarApps/BuiltinAppsSwitcher";
import SharedAppsSwitcher from "../NavBarApps/SharedAppsSwitcher";
import { sessionActions as sessionActionsImport } from "../../store/session-slice";
import { windowServiceActions } from "../../store/window-service-slice";
import { openAppWindow } from "../../services/window";
import { activateBrowser } from "../../hubs/WindowService";
import {
  isSharedAppWindow,
} from "../../util/sharedApps";
import { isOnlineToolWindow } from "../../builtin";
import { OTHERS_BROWSER_CARD_ID } from "../LaunchPad3D/othersBrowser";

const SWITCHER_HOVER_OPEN_MS = 350;
const SWITCHER_HOVER_CLOSE_MS = 280;

function Desktop(props) {
  const dispatch = useDispatch();
  const personId = useSelector((state: any) => state.app.personId);
  const profileId = useSelector((state: any) => state.app.profileId);
  const isLocal = useSelector((state: any) => state.workspace.isLocal);
  const workspace = useSelector((state: any) => state.workspace.selectedWorkspace);
  const workspaceId = useSelector(
    (state: any) => state.workspace.selectedWorkspace.id
  );
  const homeWorkspaceId = useSelector((state: any) => state.user.homeWorkspace);
  const desktop = useSelector((state: any) => state.workspace.selectedDesktop);
  const isDesktopsEnabled = useSelector(
    (state: any) => state.settings.isDesktopsEnabled
  );
  const desktopVisualMode = useSelector(
    (state: any) =>
      state.settings.desktopVisualMode ||
      state.settings.launchpadVisualMode ||
      "2d"
  );
  const is3dExperienceEnabled = useSelector(
    (state: any) => !!state.settings.is3dExperienceEnabled
  );
  const is3dDesktop =
    desktopVisualMode === "3d" && is3dExperienceEnabled;
  const isSelectedDesktop = desktop?.id === props.id;
  const activeTabId = useSelector((state: any) => state.session.activeTabId);
  const items = useSelector((state: any) => state.workspace.items);
  const openWindows = useSelector((state: any) => state.session.openWindows);
  const openTabs = useSelector((state: any) => state.session.openTabs);
  const windowTabs = useSelector((state: any) => state.session.windowTabs);
  const activeTabs = useSelector((state: any) => state.session.activeTabs);
  const activeWindowId = useSelector((state: any) => state.session.activeWindowId);

  const user = useSelector((state: any) => state.user);
  const route = useSelector((state: any) => state.session.route);
  const sessionState = useSelector((state: any) => state.session);
  const workspaceState = useSelector((state: any) => state.workspace);

  const widgetConfig = useSelector((state: any) => state.workspace.widgetConfig);
  const selectedWidgetId = useSelector(
    (state: any) => state.workspace.selectedWidgetId
  );
  const isAIAssistantOpen = useSelector((state: any) => state.ai.isOpen || false);
  const videoBgInteractive = useSelector(
    (state: any) => state.app.videoBgInteractive
  );

  const toggleRenameDesktopModalWindow = () => {
    dispatch(modalActions.toggleRenameDesktopModalWindow({}));
  };

  const [name, setName] = useState(props.name);
  const [widgets, setWidgets] = useState([]);
  const [partition, setPartition] = useState("");
  const [isLaunchpadActive, setIsLaunchpadActive] = useState(true);
  /** 3D: 2D launchpad overlay over the Scene desktop */
  const [isLaunchpadOverlayOpen, setIsLaunchpadOverlayOpen] = useState(false);
  const [clearZoomToken, setClearZoomToken] = useState(0);
  const [showBrowserTabSwitcher, setShowBrowserTabSwitcher] = useState(false);
  const [showAppTabSwitcher, setShowAppTabSwitcher] = useState(false);
  const [showBuiltinAppsSwitcher, setShowBuiltinAppsSwitcher] = useState(false);
  const [showSharedAppsSwitcher, setShowSharedAppsSwitcher] = useState(false);
  const [appTabSwitcherWindowId, setAppTabSwitcherWindowId] = useState<string | null>(null);
  const [appTabSwitcherAnchorX, setAppTabSwitcherAnchorX] = useState<number | null>(null);
  const [switcherPinned, setSwitcherPinned] = useState(false);

  const hoverOpenTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoverCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const switcherPinnedRef = useRef(false);

  useEffect(() => {
    switcherPinnedRef.current = switcherPinned;
  }, [switcherPinned]);

  useEffect(() => {
    setName(desktop.name.charAt(0).toUpperCase() + desktop.name.slice(1));
  }, [desktop]);

  useEffect(() => {
    const container = document.getElementById(props.id);
    if (
      (workspace.state.desktop != null ||
        workspace.state.desktop !== undefined) &&
      props.id === workspace.state.desktop
    ) {
      // container.classList.remove("d-none");
    } else {
      // container.classList.add("d-none");
    }
    if (localStorage.getItem("widget-config-v2") !== null) {
      let _widgetConfig = JSON.parse(localStorage.getItem("widget-config-v2"));
      if (_widgetConfig)
        dispatch(workspaceActions.setWidgetConfig(_widgetConfig));
    }

    const desktopBody = document.getElementById("desktop-body");
    if (desktopBody === null) return;
    if (desktopBody.classList.contains("scaled")) {
      desktopBody.classList.remove("scaled");
      setTimeout(() => {
        desktopBody.classList.add("scaled");
      }, 300);
    } else {
      setTimeout(() => {
        desktopBody.classList.add("scaled");
      }, 300);
    }
  }, [workspace, workspaceId]);

  useEffect(() => {
    if (activeTabId === null && activeTabId === undefined) return;
    const lpcontainer = document.getElementById(props.id);
    const spaceRight = document.getElementById("space-right");
    if (spaceRight === null) return;
    if (activeTabId === "launchpad") {
      //lpcontainer.classList.remove("d-none");
      spaceRight.classList.remove("d-none");
    } else {
      //lpcontainer.classList.add("d-none");
      spaceRight.classList.add("d-none");
    }
  }, [activeTabId]);

  useEffect(() => {
    if (is3dDesktop && activeWindowId && activeWindowId !== "launchpad") {
      setIsLaunchpadOverlayOpen(false);
      setIsLaunchpadActive(false);
    }
    if (activeWindowId === "launchpad") {
      setIsLaunchpadActive(true);
    } else {
      setIsLaunchpadActive(false);
    }
    if (!activeWindowId?.startsWith("browser_")) {
      setShowBrowserTabSwitcher(false);
    }
    if (
      !activeWindowId ||
      activeWindowId === "launchpad" ||
      activeWindowId.startsWith("browser_")
    ) {
      setShowAppTabSwitcher(false);
      setAppTabSwitcherWindowId(null);
      setAppTabSwitcherAnchorX(null);
    }
    setSwitcherPinned(false);
  }, [activeWindowId]);

  useEffect(() => {
    log.info("widgetConfig", widgetConfig);
    let _partition = "";
    if (route === "authenticated") {
      _partition =
        sessionState.isInSession &&
        workspaceState.currentSession &&
        workspaceState.currentSession.isolated
          ? "persist:" + user.username + "_" + workspaceState.currentSession.id
          : "persist:" + user.username + "_" + workspace.id;
    } else {
      _partition =
        sessionState.isInSession &&
        workspaceState.currentSession &&
        workspaceState.currentSession.isolated
          ? "persist:" + workspaceState.currentSession.id
          : "persist:" + workspace.id;
    }
    setPartition(_partition);
    if (widgetConfig && widgetConfig[workspaceId]) {
      setWidgets(widgetConfig[workspaceId].widgets);
      if (widgetConfig[workspaceId].widgets.length > 0) {
        dispatch(
          workspaceActions.setSelectedWidgetId(
            widgetConfig[workspaceId].widgets[0].id
          )
        );
      }
    }
  }, [widgetConfig]);

  useEffect(() => {
    log.debug("selectedWidgetId", selectedWidgetId);
    const _widgets = document.getElementsByClassName("widget");
    const _webviews = document.getElementsByClassName("widget-webview");
    for (let i = 0; i < _webviews.length; i++) {
      _webviews[i].classList.remove("selected");
    }
    for (let i = 0; i < _widgets.length; i++) {
      _widgets[i].classList.remove("selected");
    }

    const _widget = document.getElementById("widget-item-" + selectedWidgetId);
    const _webview = document.getElementById(
      "widget-webview-" + selectedWidgetId
    );
    if (_webview) {
      _webview.classList.add("selected");
      _widget.classList.add("selected");
    }
  }, [selectedWidgetId]);

  useEffect(() => {
    const spaceContainer = document.getElementById(props.id);

    if (spaceContainer) {
      if (isAIAssistantOpen) {
        spaceContainer.classList.add("chat-assistant-open");
      } else {
        spaceContainer.classList.remove("chat-assistant-open");
      }
    }
  }, [isAIAssistantOpen, props.id]);

  function onLayoutChange(layout) {
    log.debug("Layout changed", layout);
  }

  function onClickBackDrop() {
    const _space_top = document.getElementById("space-top");
    const _space_right = document.getElementById("space-right");
    //hide
    _space_top.classList.remove("d-none");
    _space_right.classList.remove("long");
    const _widgets = document.getElementsByClassName("widget");
    for (let i = 0; i < _widgets.length; i++) {
      if (_widgets[i].classList.contains("d-none")) {
        _widgets[i].classList.remove("d-none");
      } else {
        // @ts-expect-error TS(2339): Property 'style' does not exist on type 'Element'.
        _widgets[i].style.transform =
          "perspective(300px) rotateX(30deg) scale(0.9) translateY(0px) translateX(0px);";
      }
    }

    dispatch(workspaceActions.setSelectedWidgetId(0));

    setTimeout(() => {
      const widgetsRow = document.getElementById("widgets-row-id");
      const widgetsBackdrop = document.getElementById("widget-backdrop");
      widgetsRow.classList.remove("noscroll");
      widgetsBackdrop.classList.remove("active");
    }, 500);
  }

  function clearHoverTimers() {
    if (hoverOpenTimerRef.current) {
      clearTimeout(hoverOpenTimerRef.current);
      hoverOpenTimerRef.current = null;
    }
    if (hoverCloseTimerRef.current) {
      clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  }

  function closeAppTabSwitcher() {
    setShowAppTabSwitcher(false);
    setAppTabSwitcherWindowId(null);
    setAppTabSwitcherAnchorX(null);
  }

  function closeAllSwitchers() {
    clearHoverTimers();
    setShowBrowserTabSwitcher(false);
    setShowBuiltinAppsSwitcher(false);
    setShowSharedAppsSwitcher(false);
    closeAppTabSwitcher();
    setSwitcherPinned(false);
  }

  function openBrowserSwitcher(pinned: boolean) {
    clearHoverTimers();
    closeAppTabSwitcher();
    setShowBuiltinAppsSwitcher(false);
    setShowSharedAppsSwitcher(false);
    setShowBrowserTabSwitcher(true);
    setSwitcherPinned(pinned);
  }

  function openBuiltinAppsSwitcher(pinned: boolean) {
    clearHoverTimers();
    closeAppTabSwitcher();
    setShowBrowserTabSwitcher(false);
    setShowSharedAppsSwitcher(false);
    setShowBuiltinAppsSwitcher(true);
    setSwitcherPinned(pinned);
  }

  function openSharedAppsSwitcher(pinned: boolean) {
    clearHoverTimers();
    closeAppTabSwitcher();
    setShowBrowserTabSwitcher(false);
    setShowBuiltinAppsSwitcher(false);
    setShowSharedAppsSwitcher(true);
    setSwitcherPinned(pinned);
  }

  function openAppSwitcher(appId: string, pinned: boolean, anchorX?: number) {
    // Browser windows belong in BrowserTabSwitcher, not AppTabSwitcher
    if (openWindows[appId]?.type === "browser") return;

    clearHoverTimers();
    setShowBrowserTabSwitcher(false);
    setShowBuiltinAppsSwitcher(false);
    setShowSharedAppsSwitcher(false);
    setAppTabSwitcherWindowId(appId);
    if (typeof anchorX === "number") {
      setAppTabSwitcherAnchorX(anchorX);
    }
    setShowAppTabSwitcher(true);
    setSwitcherPinned(pinned);
  }

  function scheduleHoverClose() {
    if (switcherPinnedRef.current) return;
    if (hoverCloseTimerRef.current) {
      clearTimeout(hoverCloseTimerRef.current);
    }
    hoverCloseTimerRef.current = setTimeout(() => {
      hoverCloseTimerRef.current = null;
      if (!switcherPinnedRef.current) {
        setShowBrowserTabSwitcher(false);
        setShowBuiltinAppsSwitcher(false);
        setShowSharedAppsSwitcher(false);
        setShowAppTabSwitcher(false);
        setAppTabSwitcherWindowId(null);
        setAppTabSwitcherAnchorX(null);
      }
    }, SWITCHER_HOVER_CLOSE_MS);
  }

  function cancelHoverClose() {
    if (hoverCloseTimerRef.current) {
      clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  }

  function handleBrowserHoverStart() {
    cancelHoverClose();
    if (hoverOpenTimerRef.current) {
      clearTimeout(hoverOpenTimerRef.current);
    }
    hoverOpenTimerRef.current = setTimeout(() => {
      hoverOpenTimerRef.current = null;
      if (switcherPinnedRef.current) return;
      openBrowserSwitcher(false);
    }, SWITCHER_HOVER_OPEN_MS);
  }

  function handleAppHoverStart(appId: string, anchorX?: number) {
    if (openWindows[appId]?.type === "browser") return;

    cancelHoverClose();
    if (hoverOpenTimerRef.current) {
      clearTimeout(hoverOpenTimerRef.current);
    }
    hoverOpenTimerRef.current = setTimeout(() => {
      hoverOpenTimerRef.current = null;
      if (switcherPinnedRef.current) return;
      openAppSwitcher(appId, false, anchorX);
    }, SWITCHER_HOVER_OPEN_MS);
  }

  function handleDockIconHoverEnd() {
    if (hoverOpenTimerRef.current) {
      clearTimeout(hoverOpenTimerRef.current);
      hoverOpenTimerRef.current = null;
    }
    scheduleHoverClose();
  }

  function handleSwitcherHoverStart() {
    cancelHoverClose();
    if (hoverOpenTimerRef.current) {
      clearTimeout(hoverOpenTimerRef.current);
      hoverOpenTimerRef.current = null;
    }
  }

  function handleSwitcherHoverEnd() {
    scheduleHoverClose();
  }

  useEffect(() => {
    return () => clearHoverTimers();
  }, []);

  function handleSelectApp(appId: string, anchorX?: number) {
    clearHoverTimers();
    setShowBrowserTabSwitcher(false);
    const app = openWindows[appId];
    if (!app || app.type === "browser") return;

    if (is3dDesktop) {
      setIsLaunchpadOverlayOpen(false);
      setIsLaunchpadActive(false);
    }

    if (activeWindowId === appId) {
      const currentTabWindow = activeTabId ? openTabs[activeTabId]?.window : null;
      if (currentTabWindow !== appId) {
        // Currently viewing another window's tab (e.g. a browser tab) — return to this app's last tab
        closeAllSwitchers();
        const tabIds = windowTabs[app.id] || [];
        const lastTabId =
          (activeTabs[app.id] && openTabs[activeTabs[app.id]] && activeTabs[app.id]) ||
          tabIds.find((id: string) => openTabs[id]);
        if (lastTabId && openTabs[lastTabId]) {
          dispatch(sessionActionsImport.setActiveTab({ data: openTabs[lastTabId] }));
        }
        return;
      }

      // Already on this app — toggle flat tab screenshot switcher
      if (showAppTabSwitcher && appTabSwitcherWindowId === appId) {
        closeAllSwitchers();
      } else {
        openAppSwitcher(appId, true, anchorX);
      }
      return;
    }

    closeAllSwitchers();

    if (app.location === "external") {
      openAppWindow(
        app.id,
        app.start_url,
        app.window_type,
        app.is_stateful,
        app.show_controls
      );
      return;
    }

    // 3D: orbit card to the desk without activating / HUD focus
    if (is3dDesktop) {
      if (activeWindowId && activeWindowId !== "launchpad") {
        dispatch(
          sessionActionsImport.getBackToLaunchPad({
            data: { desktopId: desktop.id },
          })
        );
      }
      window.dispatchEvent(new CustomEvent("desktop3d-clear-zoom"));
      dispatch(
        windowServiceActions.bringDesktop3dCardToFront({ cardId: appId })
      );
      return;
    }

    dispatch(sessionActionsImport.setActiveWindow({ data: app }));
    // Cover TabWindow until OPWebView finishes loading (or safety timeout)
    const tabIds = windowTabs[app.id] || [];
    const activeTabForApp = activeTabs[app.id];
    const wakeTab =
      (activeTabForApp && openTabs[activeTabForApp]) ||
      (tabIds[0] && openTabs[tabIds[0]]);
    if (
      openWindows[app.id].sleeping === true ||
      wakeTab?.sleeping === true
    ) {
      dispatch(appActions.showSplashScreen({}));
    }
  }

  function handleLaunchpadClick() {
    closeAllSwitchers();
    if (is3dDesktop) {
      setIsLaunchpadOverlayOpen((open) => {
        const next = !open;
        if (next) {
          setClearZoomToken((t) => t + 1);
          window.dispatchEvent(new CustomEvent("desktop3d-clear-zoom"));
          setIsLaunchpadActive(true);
          dispatch(
            sessionActionsImport.getBackToLaunchPad({
              data: { desktopId: desktop.id },
            })
          );
        } else {
          setIsLaunchpadActive(false);
        }
        return next;
      });
      return;
    }
    setIsLaunchpadActive(true);
    dispatch(
      sessionActionsImport.getBackToLaunchPad({
        data: {
          desktopId: desktop.id,
        },
      })
    );
  }

  function handleBrowserClick() {
    clearHoverTimers();
    closeAppTabSwitcher();

    if (activeWindowId?.startsWith("browser_")) {
      if (showBrowserTabSwitcher) {
        closeAllSwitchers();
      } else {
        openBrowserSwitcher(true);
      }
      return;
    }

    setShowBrowserTabSwitcher(false);
    setSwitcherPinned(false);

    // 3D: bring Others screen to desk front without activating
    if (is3dDesktop) {
      const hasBrowser = Object.values(openWindows).some(
        (w: any) => w?.type === "browser" && w.workspace === workspace.id
      );
      if (hasBrowser) {
        if (activeWindowId && activeWindowId !== "launchpad") {
          dispatch(
            sessionActionsImport.getBackToLaunchPad({
              data: { desktopId: desktop.id },
            })
          );
        }
        window.dispatchEvent(new CustomEvent("desktop3d-clear-zoom"));
        dispatch(
          windowServiceActions.bringDesktop3dCardToFront({
            cardId: OTHERS_BROWSER_CARD_ID,
          })
        );
        return;
      }
    }

    const homePage = "https://www.google.com/";
    activateBrowser(
      homePage,
      workspace,
      desktop,
      openWindows,
      items,
      isLocal,
      dispatch
    );
  }

  function handleUtilitiesClick() {
    clearHoverTimers();
    closeAppTabSwitcher();
    setShowBrowserTabSwitcher(false);
    setShowSharedAppsSwitcher(false);
    if (showBuiltinAppsSwitcher) {
      closeAllSwitchers();
    } else {
      openBuiltinAppsSwitcher(true);
    }
  }

  function handleSharedAppsClick() {
    clearHoverTimers();
    closeAppTabSwitcher();
    setShowBrowserTabSwitcher(false);
    setShowBuiltinAppsSwitcher(false);
    if (showSharedAppsSwitcher) {
      closeAllSwitchers();
    } else {
      openSharedAppsSwitcher(true);
    }
  }

  // Dock apps: current-space windows only (tools / shared apps use their menus)
  const filteredApps = Object.values(openWindows).filter((window: any) => {
    const isValidType =
      window.type === "app" || window.type === "link" || window.type === "xapp";
    if (!isValidType) return false;
    // My Apps / xapps live in the My Apps menu, not the space dock
    if (isSharedAppWindow(window, homeWorkspaceId)) return false;
    if (isOnlineToolWindow(window)) return false;
    if (window.type === "xapp") return false;
    return window.workspace === workspace.id;
  });

  const apps: any[] = filteredApps;

  // Calculate browser tabs count
  const browserTabsCount = Object.values(openTabs).filter(
    (tab: any) => tab.type === "browser" && tab.workspace === workspace.id
  ).length;

  return (
    <>
      {is3dDesktop && isSelectedDesktop ? (
        <>
          {/* Keep mounted and hide so launch icons don't reload on reopen */}
          <div
            className={`desktop-3d-launchpad-overlay${
              isLaunchpadOverlayOpen ? "" : " d-none"
            }`}
          >
              <div
                className="desktop-3d-launchpad-overlay-backdrop"
                onClick={() => {
                  setIsLaunchpadOverlayOpen(false);
                  setIsLaunchpadActive(false);
                }}
              />
              <div className="desktop-3d-launchpad-overlay-panel">
                <div className="container-fluid launchpad-container h-100">
                  {isDesktopsEnabled ? (
                    <div className="row">
                      <div className="col">
                        <div className="d-flex justify-content-center mt-3">
                          <span
                            className="desktop-name"
                            onClick={() => toggleRenameDesktopModalWindow()}
                          >
                            {name}
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : null}
                  <div className="row flex-grow-1">
                    <div className="col">
                      <LaunchPadBody />
                    </div>
                  </div>
                </div>
              </div>
            </div>
        </>
      ) : (
        isSelectedDesktop && (
        <div
          id={props.id}
          className={`w-100 space-container ${isAIAssistantOpen ? 'chat-assistant-open' : ''}${
            activeTabId !== "launchpad" ? " d-none" : ""
          }`}
        >
          <DesktopMenu />
          <VideoBackgroundControls />
          <div className={`desktop-top-controls d-flex align-items-center ${isAIAssistantOpen ? 'chat-assistant-open' : ''}`}>
            {is3dExperienceEnabled ? (
              <Desktop3DChrome showLayoutControls={false} />
            ) : null}

            <Button
              color="dark"
              onClick={() => dispatch(aiAppsActions.toggle("ai"))}
              className="chat-assistant-button"
              title="AI Assistant"
            >
              <Robot size={16} />
            </Button>
          </div>
          <div
            id="desktop-body"
            className="d-flex flex-column justify-content-between align-items-center w-100 space-body scaled"
          >
            <div
              id="space-top"
              className="d-flex flex-column justify-content-center space-top"
            >
              <div className="d-flex justify-content-center">
                <DateTime />
              </div>
              <div className="d-flex w-100 justify-content-center">
                {isLaunchpadActive && !videoBgInteractive ? (
                  <SearchBar id="searchBar" />
                ) : (
                  <></>
                )}
              </div>
            </div>

            <div
              id="space-right"
              className="d-flex justify-content-center align-items-center space-right p-0"
            >
              <div 
                id="launchpad-idx" 
                className={`launchpad-desktop ${!isLaunchpadActive || videoBgInteractive ? 'd-none' : ''}`}
              >
                <div className="container-fluid launchpad-container">
                  {isDesktopsEnabled ? (
                    <div className="row">
                      <div className="col">
                        <div className="d-flex justify-content-center mt-3">
                          {isDesktopsEnabled ? (
                            <span
                              className="desktop-name"
                              onClick={() => toggleRenameDesktopModalWindow()}
                            >
                              {name}
                            </span>
                          ) : (
                            <span className="desktop-name">
                              {" "}
                              <br />{" "}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <></>
                  )}
                  <div className="row">
                    <div className="col">
                      <LaunchPadBody />
                    </div>
                  </div>
                </div>
              </div>
              <div className="pages-wrapper d-none">
                <Pages onLaunchpadActive={setIsLaunchpadActive} />
              </div>
              <div className="d-none">
                <div
                  id="widget-backdrop"
                  className="widget-backdrop"
                  onClick={() => onClickBackDrop()}
                ></div>
                <div className="container-fluid h-100 widgets-container">
                  <div
                    id="widgets-row-id"
                    className="row widgets-row w-100 h-100 d-flex justify-content-center align-items-start"
                  >
                    {widgets.map((widget) => {
                      return partition !== "" ? (
                        <Widget
                          key={widget.id}
                          id={widget.id}
                          name={widget.name}
                          url={widget.url}
                          partition={partition}
                        />
                      ) : (
                        <></>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        )
      )}
      
      <AppsOverlayMenu
        apps={apps}
        activeWindowId={activeWindowId}
        onSelectApp={handleSelectApp}
        onLaunchpadClick={handleLaunchpadClick}
        onBrowserClick={handleBrowserClick}
        onUtilitiesClick={handleUtilitiesClick}
        onSharedAppsClick={handleSharedAppsClick}
        onBrowserHoverStart={handleBrowserHoverStart}
        onBrowserHoverEnd={handleDockIconHoverEnd}
        onAppHoverStart={handleAppHoverStart}
        onAppHoverEnd={handleDockIconHoverEnd}
        isLaunchpadActive={
          is3dDesktop ? isLaunchpadOverlayOpen : isLaunchpadActive
        }
        isUtilitiesActive={showBuiltinAppsSwitcher}
        isSharedAppsActive={showSharedAppsSwitcher}
        browserTabsCount={browserTabsCount}
        suppressAutoHide={
          showBrowserTabSwitcher ||
          showAppTabSwitcher ||
          showBuiltinAppsSwitcher ||
          showSharedAppsSwitcher ||
          isLaunchpadOverlayOpen
        }
      />

      <BrowserTabSwitcher
        open={showBrowserTabSwitcher}
        onClose={closeAllSwitchers}
        onMouseEnter={handleSwitcherHoverStart}
        onMouseLeave={handleSwitcherHoverEnd}
      />

      <BuiltinAppsSwitcher
        open={showBuiltinAppsSwitcher}
        onClose={closeAllSwitchers}
        onMouseEnter={handleSwitcherHoverStart}
        onMouseLeave={handleSwitcherHoverEnd}
      />

      <SharedAppsSwitcher
        open={showSharedAppsSwitcher}
        onClose={closeAllSwitchers}
        onMouseEnter={handleSwitcherHoverStart}
        onMouseLeave={handleSwitcherHoverEnd}
      />

      <AppTabSwitcher
        open={showAppTabSwitcher}
        windowId={appTabSwitcherWindowId}
        anchorX={appTabSwitcherAnchorX}
        onClose={closeAllSwitchers}
        onMouseEnter={handleSwitcherHoverStart}
        onMouseLeave={handleSwitcherHoverEnd}
      />
    </>
  );
}

export default Desktop;
