"use client";

import { useMemo } from "react";
import iebc from "@/assets/data/iebc.json";

const selectClassName =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-60";

type Props = {
  county: string;
  constituency: string;
  ward: string;
  onCountyChange: (value: string) => void;
  onConstituencyChange: (value: string) => void;
  onWardChange: (value: string) => void;
  disabled?: boolean;
};

export function ProfileLocationFields({
  county,
  constituency,
  ward,
  onCountyChange,
  onConstituencyChange,
  onWardChange,
  disabled = false,
}: Props) {
  const constituencies = useMemo(() => {
    if (!county) return [];
    const match = iebc.counties.find((item) => item.name === county);
    return match?.constituencies ?? [];
  }, [county]);

  const wards = useMemo(() => {
    if (!constituency) return [];
    const match = constituencies.find((item) => item.name === constituency);
    return match?.wards ?? [];
  }, [constituencies, constituency]);

  return (
    <div className="space-y-3">
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-muted-foreground">
          County
        </span>
        <select
          value={county}
          disabled={disabled}
          onChange={(e) => {
            onCountyChange(e.target.value);
            onConstituencyChange("");
            onWardChange("");
          }}
          className={selectClassName}
        >
          <option value="">Select county</option>
          {iebc.counties.map((item) => (
            <option key={item.name} value={item.name}>
              {item.name}
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className="mb-1 block text-xs font-medium text-muted-foreground">
          Constituency
        </span>
        <select
          value={constituency}
          disabled={disabled || !county}
          onChange={(e) => {
            onConstituencyChange(e.target.value);
            onWardChange("");
          }}
          className={selectClassName}
        >
          <option value="">Select constituency</option>
          {constituencies.map((item) => (
            <option key={item.name} value={item.name}>
              {item.name}
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className="mb-1 block text-xs font-medium text-muted-foreground">
          Ward
        </span>
        <select
          value={ward}
          disabled={disabled || !constituency}
          onChange={(e) => onWardChange(e.target.value)}
          className={selectClassName}
        >
          <option value="">Select ward</option>
          {wards.map((item) => (
            <option key={item.name} value={item.name}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
