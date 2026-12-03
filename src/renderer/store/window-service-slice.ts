import { createSlice } from "@reduxjs/toolkit";
import { v4 as uuidv4 } from "uuid";

const windowServiceSlice = createSlice({
  name: "window-service",
  initialState: {
    serviceActionId: "",
    serviceAction: "",
    newTabWindowId: "",
    newTabUrl: "",
    /** When false, create the tab without activating its window (stay on current app). */
    newTabActivate: true,
    /** Window id whose dock icon should animate (link-opened new tab) */
    dockPulseWindowId: "",
    dockPulseToken: 0,
    /** 3D desk: window/card currently facing the seat (may differ from activeWindowId while browsing) */
    desktop3dDeskWindowId: "" as string,
    /** 3D: dock asked to orbit a card to the front without activating / HUD focus */
    desktop3dBringToFrontCardId: "" as string,
    desktop3dBringToFrontToken: 0,
    closeTabId: "",
    closeWindowId: "",
    showCloseWindowConfirmation: false,
    sleepWindowId: "",
    moveTabToExternalWindowTabId: "",
    searchQuery: "",
    newRemoteApp: {
        name: "", application: "", processId: "", url: "", storeData: {}
    },
    stoppedRemoteProcessWindowId: "",
    searchEngine: {
      id: "google",
      name: "Google",
      icon: "./images/store/icon/google.png",
      login: "https://www.google.co.uk",
      search: "https://www.google.co.uk/search?q="
    },
  },
  reducers: {
    setWindowServiceAction(state, action) {
        state.serviceAction = action.payload;
        state.serviceActionId = uuidv4();
    },
    openNewTab(state, action) {
        state.newTabWindowId = action.payload.windowId;
        state.newTabUrl = action.payload.url;
        state.newTabActivate = action.payload.activate !== false;
        state.serviceAction = "newTab";
        state.serviceActionId = uuidv4();
    },
    /** Briefly animate the dock icon for the given window (e.g. link opened a new tab). */
    pulseDockIcon(state, action) {
        state.dockPulseWindowId = action.payload.windowId || "";
        state.dockPulseToken = Date.now();
    },
    setDesktop3dDeskWindowId(state, action) {
        state.desktop3dDeskWindowId = action.payload || "";
    },
    /** Orbit a scene card to the desk front; does not activate the window. */
    bringDesktop3dCardToFront(state, action) {
        state.desktop3dBringToFrontCardId = action.payload?.cardId || action.payload || "";
        state.desktop3dBringToFrontToken = Date.now();
    },
    openRemoteApp(state, action) {
        state.newRemoteApp.name = action.payload.name;
        state.newRemoteApp.application = action.payload.application;
        state.newRemoteApp.processId = action.payload.processId;
        state.newRemoteApp.url = action.payload.url;
        state.newRemoteApp.storeData = action.payload.storeData;
        state.serviceAction = "openRemoteApp";
        state.serviceActionId = uuidv4();
    },
    stoppedRemoteProcess(state, action) {
        state.stoppedRemoteProcessWindowId = action.payload;
        state.serviceAction = "stoppedRemoteProcess";
        state.serviceActionId = uuidv4();
    },
    closeTab(state, action) {
        state.closeTabId = action.payload;
        state.serviceAction = "closeTab";
        state.serviceActionId = uuidv4();
    },
    closeWindow(state, action) {
        state.closeWindowId = action.payload;
        state.showCloseWindowConfirmation = true;
        state.serviceAction = "closeWindow";
        state.serviceActionId = uuidv4();
    },
    closeWindowNoConfirmation(state, action) {
        state.closeWindowId = action.payload;
        state.showCloseWindowConfirmation = false;
        state.serviceAction = "closeWindowConfirmation";
        state.serviceActionId = uuidv4();
    },
    closeBrowser(state, action) {
        state.serviceAction = "closeBrowser";
        state.serviceActionId = uuidv4();
    },
    sleepWindow(state, action) {
        state.sleepWindowId = action.payload;
        state.serviceAction = "sleepWindow";
        state.serviceActionId = uuidv4();
    },
    closeAllWindows(state, action) {
        state.serviceAction = "closeAllWindows";
        state.serviceActionId = uuidv4();
    },
    moveTabToExternalWindow(state, action) {
        state.moveTabToExternalWindowTabId = action.payload;
        state.serviceAction = "moveTabToExternalWindow";
        state.serviceActionId = uuidv4();
    },
    setSearchQuery(state, action) {
        state.searchQuery = action.payload;
    },
    setSearchEngine(state, action) {
        state.searchEngine = action.payload;
    },
  },
});

export const windowServiceActions = windowServiceSlice.actions;

export default windowServiceSlice;
