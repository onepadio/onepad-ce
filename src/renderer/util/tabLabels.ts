import { v4 as uuidv4 } from "uuid";
import { sessionActions } from "../store/session-slice";

export type TabLabel = {
  id: string;
  name: string;
  color: string;
};

export const LABEL_COLORS = [
  "#ef4444", // red
  "#f97316", // orange
  "#eab308", // yellow
  "#22c55e", // green
  "#14b8a6", // teal
  "#3b82f6", // blue
  "#8b5cf6", // violet
  "#ec4899", // pink
] as const;

export const ALL_LABELS_FILTER = "__all__";
export const NO_LABEL_FILTER = "__none__";

function storageKey(workspaceId: string): string {
  return `browser-tab-labels:${workspaceId}`;
}

export function loadLabels(workspaceId: string | null | undefined): TabLabel[] {
  if (!workspaceId) return [];
  try {
    const raw = localStorage.getItem(storageKey(workspaceId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item: any) =>
        item &&
        typeof item.id === "string" &&
        typeof item.name === "string" &&
        typeof item.color === "string"
    );
  } catch {
    return [];
  }
}

export function saveLabels(
  workspaceId: string | null | undefined,
  labels: TabLabel[]
): void {
  if (!workspaceId) return;
  try {
    localStorage.setItem(storageKey(workspaceId), JSON.stringify(labels));
  } catch {
    // ignore quota / private mode
  }
}

export function createLabel(
  workspaceId: string,
  name: string,
  color: string,
  existing?: TabLabel[]
): TabLabel[] {
  const labels = existing ? [...existing] : loadLabels(workspaceId);
  const trimmed = name.trim();
  if (!trimmed) return labels;
  const next: TabLabel = {
    id: uuidv4(),
    name: trimmed,
    color: color || LABEL_COLORS[0],
  };
  labels.push(next);
  saveLabels(workspaceId, labels);
  return labels;
}

export function updateLabel(
  workspaceId: string,
  labelId: string,
  patch: Partial<Pick<TabLabel, "name" | "color">>,
  existing?: TabLabel[]
): TabLabel[] {
  const labels = existing ? [...existing] : loadLabels(workspaceId);
  const idx = labels.findIndex((l) => l.id === labelId);
  if (idx < 0) return labels;
  const current = labels[idx];
  labels[idx] = {
    ...current,
    name:
      patch.name !== undefined
        ? patch.name.trim() || current.name
        : current.name,
    color: patch.color !== undefined ? patch.color : current.color,
  };
  saveLabels(workspaceId, labels);
  return labels;
}

/**
 * Remove a label definition and clear it from any tabs that used it.
 */
export function deleteLabel(
  workspaceId: string,
  labelId: string,
  dispatch: any,
  openTabs: Record<string, any>,
  existing?: TabLabel[]
): TabLabel[] {
  const labels = (existing ? [...existing] : loadLabels(workspaceId)).filter(
    (l) => l.id !== labelId
  );
  saveLabels(workspaceId, labels);

  const nextTabs = { ...openTabs };
  let changed = false;
  Object.keys(nextTabs).forEach((tabId) => {
    if (nextTabs[tabId]?.labelId === labelId) {
      nextTabs[tabId] = { ...nextTabs[tabId], labelId: null };
      changed = true;
    }
  });
  if (changed) {
    dispatch(sessionActions.setOpenTabs({ data: nextTabs }));
  }
  return labels;
}

export function setTabLabel(
  tabId: string,
  labelId: string | null,
  dispatch: any,
  openTabs: Record<string, any>
): void {
  const tab = openTabs?.[tabId];
  if (!tab) return;
  if ((tab.labelId ?? null) === labelId) return;
  dispatch(
    sessionActions.setOpenTabs({
      data: {
        ...openTabs,
        [tabId]: { ...tab, labelId },
      },
    })
  );
}

export function getLabelById(
  labels: TabLabel[],
  labelId: string | null | undefined
): TabLabel | null {
  if (!labelId) return null;
  return labels.find((l) => l.id === labelId) || null;
}
