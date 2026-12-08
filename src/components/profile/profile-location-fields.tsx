"use client";

import { useMemo } from "react";
import iebc from "@/assets/data/iebc.json";
import { eacChildren, eacDoc, eacLabels } from "@/lib/eac-geo";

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
  country?: string | null;
};

export function ProfileLocationFields({
  county,
  constituency,
  ward,
  onCountyChange,
  onConstituencyChange,
  onWardChange,
  disabled = false,
  country,
}: Props) {
  const hierarchy = eacDoc(country);
  const labels = eacLabels(country);
  const admin1 = hierarchy ? hierarchy.units : iebc.counties;
  const constituencies = useMemo(() => {
    if (!county) return [];
    if (hierarchy) return eacChildren(hierarchy.country, county, 1);
    const match = iebc.counties.find((item) => item.name === county);
    return match?.constituencies ?? [];
  }, [county, hierarchy]);

  const wards = useMemo(() => {
    if (!constituency) return [];
    if (hierarchy) return eacChildren(hierarchy.country, constituency, 2);
    const match = constituencies.find((item) => item.name === constituency);
    return match && "wards" in match ? match.wards ?? [] : [];
  }, [constituencies, constituency, hierarchy]);

  return (
    <div className="space-y-3">
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-muted-foreground">
          {labels?.admin1 ?? "County"}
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
          {admin1.map((item) => (
            <option key={item.name} value={item.name}>
              {item.name}
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className="mb-1 block text-xs font-medium text-muted-foreground">
          {labels?.admin2 ?? "Constituency"}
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
          {labels?.admin3 ?? "Ward"}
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
