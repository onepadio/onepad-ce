import { createSlice } from "@reduxjs/toolkit";

const windowSlice = createSlice({
  name: "window",
  initialState: {
    windows: {},
    showSidebar: false,
    /** When true, tab bar stays open (ignores mouse-leave auto-hide). */
    sidebarPinned: false,
    activeBar: "tabs",
    sideBarSize: "xs",
    tabStyle: "sidebar",
  },
  reducers: {
    setWindows(state, action) {
        state.windows = action.payload.data;
    },
    setSideBarSize(state, action) {
        state.sideBarSize = action.payload.data;
    },
    setTabStyle(state, action) {
        state.tabStyle = action.payload.data;
    },
    toggleShowSidebar(state, action) {
        state.showSidebar = !state.showSidebar;
        if (!state.showSidebar) {
          state.sidebarPinned = false;
        }
    },
    showSideBar(state, action) {
        state.showSidebar = true;
    },
    hideSidebar(state, action) {
        // Pinned tab bar stays open unless explicitly unpinned.
        if (state.sidebarPinned && !action.payload?.force) {
          return;
        }
        state.showSidebar = false;
        state.sidebarPinned = false;
    },
    pinSidebar(state) {
        state.showSidebar = true;
        state.sidebarPinned = true;
    },
    unpinSidebar(state) {
        state.sidebarPinned = false;
        state.showSidebar = false;
    },
    /** Address bar control: pin+open, or unpin+close. */
    togglePinSidebar(state) {
        if (state.sidebarPinned) {
          state.sidebarPinned = false;
          state.showSidebar = false;
        } else {
          state.showSidebar = true;
          state.sidebarPinned = true;
        }
    },
    setActiveBar(state, action) {
        state.activeBar = action.payload;
        state.showSidebar = true;
    }
  },
});

export const windowActions = windowSlice.actions;

export default windowSlice;
