import ug from "@/assets/data/geo/eac/ug.json";
import tz from "@/assets/data/geo/eac/tz.json";
import rw from "@/assets/data/geo/eac/rw.json";
import bi from "@/assets/data/geo/eac/bi.json";
import ss from "@/assets/data/geo/eac/ss.json";
import cd from "@/assets/data/geo/eac/cd.json";
import so from "@/assets/data/geo/eac/so.json";

export type EacUnit = {
  name: string;
  code?: string;
  children?: EacUnit[];
};

export type EacDoc = {
  country: string;
  iso: string;
  levels: { field: string; levelType: string; label: string }[];
  units: EacUnit[];
};

const DOCS = [ug, tz, rw, bi, ss, cd, so] as EacDoc[];

const ALIASES: Record<string, string> = {
  uganda: "Uganda",
  tanzania: "Tanzania",
  rwanda: "Rwanda",
  burundi: "Burundi",
  "south sudan": "South Sudan",
  somalia: "Somalia",
  "democratic republic of the congo": "Democratic Republic of the Congo",
  "democratic republic of congo": "Democratic Republic of the Congo",
  "dr congo": "Democratic Republic of the Congo",
  drc: "Democratic Republic of the Congo",
};

export function canonicalEacCountry(country?: string | null) {
  const key = (country ?? "").trim().toLowerCase();
  return ALIASES[key] ?? null;
}

export function eacDoc(country?: string | null) {
  const name = canonicalEacCountry(country);
  return DOCS.find((doc) => doc.country === name) ?? null;
}

export function hasEacFeedLevels(country?: string | null) {
  return Boolean(eacDoc(country));
}

export function eacLabels(country?: string | null) {
  const doc = eacDoc(country);
  if (!doc) return null;
  return {
    admin1: doc.levels[0]?.label ?? "Area",
    admin2: doc.levels[1]?.label ?? "Area",
    admin3: doc.levels[2]?.label ?? "Area",
  };
}

export function eacChildren(country: string | null | undefined, parentName: string, depth: 1 | 2) {
  const doc = eacDoc(country);
  if (!doc) return [];
  if (depth === 1) {
    return doc.units.find((unit) => unit.name === parentName)?.children ?? [];
  }
  for (const admin1 of doc.units) {
    const admin2 = admin1.children?.find((unit) => unit.name === parentName);
    if (admin2) return admin2.children ?? [];
  }
  return [];
}
