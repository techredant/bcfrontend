"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth, useUser } from "@/providers/auth-provider";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import iebc from "@/assets/data/iebc.json";
import { eacChildren, eacDoc, eacLabels } from "@/lib/eac-geo";
import { Button } from "@/components/ui/button";
import { PoliticalPalette } from "@/constants/political-theme";
import { apiPost } from "@/lib/api";
import { useUserStore } from "@/stores/userStore";
import type { AppUser } from "@/types/user";

const inputClassName =
  "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60";

function FieldLabel({ children }: { children: string }) {
  return (
    <label className="mb-1.5 block text-sm font-semibold text-foreground">
      {children}
    </label>
  );
}

export default function OnboardingLocationPage() {
  const router = useRouter();
  const { user } = useUser();
  const { getToken } = useAuth();
  const updateUserDetails = useUserStore((s) => s.updateUserDetails);
  const profileCountry = useUserStore((s) => s.userDetails?.country);
  const hierarchy = eacDoc(profileCountry);
  const labels = eacLabels(profileCountry);

  const [selectedCounty, setSelectedCounty] = useState("");
  const [selectedConstituency, setSelectedConstituency] = useState("");
  const [selectedWard, setSelectedWard] = useState("");
  const [loading, setLoading] = useState(false);

  const admin1Options = hierarchy
    ? hierarchy.units
    : iebc.counties;
  const constituencies = useMemo(() => {
    if (!selectedCounty) return [];
    if (hierarchy) return eacChildren(hierarchy.country, selectedCounty, 1);
    const county = iebc.counties.find((item) => item.name === selectedCounty);
    return county?.constituencies ?? [];
  }, [hierarchy, selectedCounty]);

  const wards = useMemo(() => {
    if (!selectedConstituency) return [];
    if (hierarchy) return eacChildren(hierarchy.country, selectedConstituency, 2);
    const constituency = constituencies.find(
      (item) => item.name === selectedConstituency,
    );
    return constituency && "wards" in constituency ? constituency.wards ?? [] : [];
  }, [constituencies, hierarchy, selectedConstituency]);

  const canSubmit =
    Boolean(selectedCounty) &&
    Boolean(selectedConstituency) &&
    Boolean(selectedWard) &&
    !loading;

  const saveLocation = async () => {
    if (!canSubmit || !user?.id) return;

    setLoading(true);

    try {
      const token = await getToken();
      await apiPost(
        "/api/users/update-location",
        {
          clerkId: user.id,
          ...(hierarchy ? { country: hierarchy.country } : {}),
          county: selectedCounty,
          constituency: selectedConstituency,
          ward: selectedWard,
        },
        token,
      );

      await user.update({
        unsafeMetadata: {
          ...user.unsafeMetadata,
          onboardingComplete: true,
        },
      });

      updateUserDetails({
        county: selectedCounty,
        constituency: selectedConstituency,
        ward: selectedWard,
      } as Partial<AppUser>);

      router.replace("/home");
    } catch (err) {
      console.error(err);
      toast.error("Could not save location");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div
        className="px-6 pb-10 pt-12 text-white"
        style={{
          background: `linear-gradient(180deg, ${PoliticalPalette.navy} 0%, #254a85 100%)`,
        }}
      >
        <div
          className="mb-4 h-1 w-12 rounded-full"
          style={{ backgroundColor: PoliticalPalette.gold }}
        />
        <span className="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-wide">
          Step 2 of 2
        </span>
        <h1 className="mt-4 text-3xl font-black tracking-tight">
          Set your location
        </h1>
        <p className="mt-2 max-w-xl text-sm text-white/75">
          Choose your county, constituency, and ward to personalize your feed.
        </p>
      </div>

      <div className="mx-auto -mt-6 w-full max-w-2xl rounded-t-3xl border border-border bg-card px-6 py-8 shadow-sm">
        <div className="space-y-5">
          <div>
            <FieldLabel>{labels?.admin1 ?? "County"}</FieldLabel>
            <select
              value={selectedCounty}
              onChange={(event) => {
                setSelectedCounty(event.target.value);
                setSelectedConstituency("");
                setSelectedWard("");
              }}
              className={inputClassName}
            >
              <option value="">{hierarchy ? `Select ${labels?.admin1}` : "Select county"}</option>
              {admin1Options.map((county) => (
                <option key={county.name} value={county.name}>
                  {county.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <FieldLabel>{labels?.admin2 ?? "Constituency"}</FieldLabel>
            <select
              value={selectedConstituency}
              onChange={(event) => {
                setSelectedConstituency(event.target.value);
                setSelectedWard("");
              }}
              disabled={!selectedCounty}
              className={inputClassName}
            >
              <option value="">{hierarchy ? `Select ${labels?.admin2}` : "Select constituency"}</option>
              {constituencies.map((constituency) => (
                <option key={constituency.name} value={constituency.name}>
                  {constituency.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <FieldLabel>{labels?.admin3 ?? "Ward"}</FieldLabel>
            <select
              value={selectedWard}
              onChange={(event) => setSelectedWard(event.target.value)}
              disabled={!selectedConstituency}
              className={inputClassName}
            >
              <option value="">{hierarchy ? `Select ${labels?.admin3}` : "Select ward"}</option>
              {wards.map((ward) => (
                <option key={ward.name} value={ward.name}>
                  {ward.name}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-xl border border-border bg-background px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Selected location
            </p>
            <p className="mt-1 text-sm font-medium text-foreground">
              {selectedCounty || "-"}
              {selectedConstituency ? ` > ${selectedConstituency}` : ""}
              {selectedWard ? ` > ${selectedWard}` : ""}
            </p>
          </div>
        </div>

        <Button
          type="button"
          disabled={!canSubmit}
          onClick={saveLocation}
          className="mt-8 w-full"
        >
          {loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            "Save & continue"
          )}
        </Button>
      </div>
    </div>
  );
}
