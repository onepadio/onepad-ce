import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { ChevronDown } from "react-bootstrap-icons";

import {
  ALL_LABELS_FILTER,
  NO_LABEL_FILTER,
  type TabLabel,
} from "../../util/tabLabels";

type FilterOption = {
  id: string;
  name: string;
  color?: string | null;
  count: number;
};

interface LabelFilterDropdownProps {
  value: string;
  labels: TabLabel[];
  allCount: number;
  noLabelCount: number;
  labelCounts: Record<string, number>;
  onChange: (value: string) => void;
}

function LabelFilterDropdown({
  value,
  labels,
  allCount,
  noLabelCount,
  labelCounts,
  onChange,
}: LabelFilterDropdownProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const options: FilterOption[] = [
    { id: ALL_LABELS_FILTER, name: "All", color: null, count: allCount },
    {
      id: NO_LABEL_FILTER,
      name: "No label",
      color: null,
      count: noLabelCount,
    },
    ...labels.map((label) => ({
      id: label.id,
      name: label.name,
      color: label.color,
      count: labelCounts[label.id] || 0,
    })),
  ];

  const selected =
    options.find((option) => option.id === value) || options[0];

  useEffect(() => {
    if (!open) return;
    const onDoc = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDoc);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className={clsx("label-filter-dropdown", open && "is-open")}
    >
      <button
        type="button"
        className="label-filter-trigger"
        aria-label="Filter by label"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="label-filter-trigger-main">
          {selected.color ? (
            <span
              className="tab-label-dot"
              style={{ backgroundColor: selected.color }}
            />
          ) : selected.id === NO_LABEL_FILTER ? (
            <span className="tab-label-dot tab-label-dot-empty" />
          ) : (
            <span className="tab-label-dot tab-label-dot-all" />
          )}
          <span className="label-filter-trigger-text">
            {selected.name} ({selected.count})
          </span>
        </span>
        <ChevronDown size={12} className="label-filter-chevron" />
      </button>

      {open ? (
        <div className="label-filter-menu" role="listbox">
          {options.map((option) => (
            <button
              key={option.id}
              type="button"
              role="option"
              aria-selected={option.id === value}
              className={clsx(
                "label-filter-option",
                option.id === value && "is-selected"
              )}
              onClick={() => {
                onChange(option.id);
                setOpen(false);
              }}
            >
              {option.color ? (
                <span
                  className="tab-label-dot"
                  style={{ backgroundColor: option.color }}
                />
              ) : option.id === NO_LABEL_FILTER ? (
                <span className="tab-label-dot tab-label-dot-empty" />
              ) : (
                <span className="tab-label-dot tab-label-dot-all" />
              )}
              <span className="label-filter-option-text">{option.name}</span>
              <span className="label-filter-option-count">{option.count}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default LabelFilterDropdown;
