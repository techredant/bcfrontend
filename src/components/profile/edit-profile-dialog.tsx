"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth, useUser } from "@/providers/auth-provider";
import { Camera, Loader2, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import axios from "axios";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { uploadProfileImage } from "@/lib/media-upload";
import { isProfileUpdatePending } from "@/lib/profile-update";
import { useUserStore } from "@/stores/userStore";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ProfileLocationFields } from "@/components/profile/profile-location-fields";
import { MediaEditorDialog } from "@/components/media/media-editor-dialog";
import type { AppUser } from "@/types/user";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userDetails: AppUser;
  onUpdated?: (user: AppUser) => void;
};

type CreateUserResponse = {
  success?: boolean;
  message?: string;
  user?: AppUser;
};

const norm = (value?: string | null) => (value ?? "").trim();

export function EditProfileDialog({
  open,
  onOpenChange,
  userDetails,
  onUpdated,
}: Props) {
  const { user } = useUser();
  const { getToken } = useAuth();
  const setUserDetails = useUserStore((s) => s.setUserDetails);

  const [loading, setLoading] = useState(false);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [county, setCounty] = useState("");
  const [constituency, setConstituency] = useState("");
  const [ward, setWard] = useState("");
  const [imagePreview, setImagePreview] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [editorFile, setEditorFile] = useState<File | null>(null);
  const prevOpenRef = useRef(false);

  const accountType = userDetails.accountType ?? "Personal Account";
  const isPersonal = accountType === "Personal Account";
  const textUpdatePending = isProfileUpdatePending(userDetails);

  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    prevOpenRef.current = open;

    if (!justOpened) return;

    setFirstName(userDetails.pendingFirstName ?? userDetails.firstName ?? "");
    setLastName(userDetails.pendingLastName ?? userDetails.lastName ?? "");
    setCompanyName(
      userDetails.pendingCompanyName ?? userDetails.companyName ?? "",
    );
    setCounty(userDetails.pendingCounty ?? userDetails.county ?? "");
    setConstituency(
      userDetails.pendingConstituency ?? userDetails.constituency ?? "",
    );
    setWard(userDetails.pendingWard ?? userDetails.ward ?? "");
    setImagePreview(userDetails.image ?? "");
    setImageFile(null);
  }, [open, userDetails]);

  const displayName =
    `${userDetails.firstName ?? ""} ${userDetails.lastName ?? ""}`.trim() ||
    userDetails.companyName ||
    "Member";

  const pickImage = (file: File | undefined) => {
    if (!file) return;
    setEditorFile(file);
  };

  const applyCroppedAvatar = (file: File) => {
    setEditorFile(null);
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const hasScheduledFieldChanges = () => {
    if (isPersonal) {
      const baseFirst = textUpdatePending
        ? (userDetails.pendingFirstName ?? userDetails.firstName)
        : userDetails.firstName;
      const baseLast = textUpdatePending
        ? (userDetails.pendingLastName ?? userDetails.lastName)
        : userDetails.lastName;
      const baseCounty = textUpdatePending
        ? (userDetails.pendingCounty ?? userDetails.county)
        : userDetails.county;
      const baseConstituency = textUpdatePending
        ? (userDetails.pendingConstituency ?? userDetails.constituency)
        : userDetails.constituency;
      const baseWard = textUpdatePending
        ? (userDetails.pendingWard ?? userDetails.ward)
        : userDetails.ward;
      return (
        norm(firstName) !== norm(baseFirst) ||
        norm(lastName) !== norm(baseLast) ||
        norm(county) !== norm(baseCounty) ||
        norm(constituency) !== norm(baseConstituency) ||
        norm(ward) !== norm(baseWard)
      );
    }
    const baseCompany = textUpdatePending
      ? (userDetails.pendingCompanyName ?? userDetails.companyName)
      : userDetails.companyName;
    return norm(companyName) !== norm(baseCompany);
  };

  const hasImageChanges = () => Boolean(imageFile);

  const handleSave = async () => {
    if (textUpdatePending && hasScheduledFieldChanges()) {
      return;
    }

    if (!hasImageChanges() && !hasScheduledFieldChanges()) {
      onOpenChange(false);
      return;
    }

    try {
      setLoading(true);

      let finalImage = userDetails.image ?? "";
      if (imageFile) {
        const uploaded = await uploadProfileImage(imageFile);
        if (!uploaded) {
          toast.error("Upload failed", {
            description: "Could not upload your profile photo. Please try again.",
          });
          return;
        }
        finalImage = uploaded;
      }

      const payload = {
        clerkId: user?.id,
        email: user?.primaryEmailAddress?.emailAddress,
        firstName: isPersonal ? firstName.trim() : "",
        lastName: isPersonal ? lastName.trim() : "",
        companyName: !isPersonal ? companyName.trim() : "",
        ...(isPersonal
          ? {
            county: county.trim(),
            constituency: constituency.trim(),
            ward: ward.trim(),
          }
          : {}),
        image: finalImage || undefined,
        nickName: userDetails.nickName,
        accountType: userDetails.accountType,
        provider: userDetails.provider || "clerk",
      };

      const token = await getToken();
      const res = await api.post<CreateUserResponse>(
        "/api/users/create-user",
        payload,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        },
      );

      const savedUser = res.data?.user;
      if (savedUser) {
        setUserDetails(savedUser);
        setImagePreview(savedUser.image ?? "");
        setImageFile(null);
        onUpdated?.(savedUser);
      }

      onOpenChange(false);
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        const data = err.response?.data as CreateUserResponse & {
          message?: string;
        };
        if (data?.user) {
          setUserDetails(data.user);
          setImagePreview(data.user.image ?? "");
          onUpdated?.(data.user);
        }
        toast.error("Could not update", {
          description:
            data?.message || "Could not save your profile. Try again later.",
        });
      } else {
        toast.error("Could not update", {
          description: "Could not save your profile. Try again later.",
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <MediaEditorDialog
        file={editorFile}
        open={Boolean(editorFile)}
        lockedAspect={1}
        onClose={() => setEditorFile(null)}
        onConfirm={applyCroppedAvatar}
      />
      <Dialog.Root open={open} onOpenChange={onOpenChange}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-full max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-card shadow-2xl outline-none">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-card px-4 py-3">
              <Dialog.Title className="text-lg font-bold">
                Edit profile
              </Dialog.Title>
              <Dialog.Close asChild>
                <Button variant="ghost" size="icon" type="button">
                  <X className="h-5 w-5" />
                </Button>
              </Dialog.Close>
            </div>

            <div className="space-y-4 p-4">
              <div className="flex flex-col items-center gap-2">
                <label className="cursor-pointer">
                  <Avatar className="h-24 w-24 border-2 border-border">
                    <AvatarImage src={imagePreview} alt={displayName} />
                    <AvatarFallback className="text-2xl">
                      {displayName[0]?.toUpperCase() ?? "?"}
                    </AvatarFallback>
                  </Avatar>
                  <span className="mt-2 flex items-center justify-center gap-1 text-xs text-muted-foreground">
                    <Camera className="h-3.5 w-3.5" />
                    Change photo
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => pickImage(e.target.files?.[0])}
                  />
                </label>
              </div>

              <div className="rounded-lg border border-border bg-muted/30 px-3 py-2 opacity-80">
                <p className="text-[11px] text-muted-foreground">
                  Account type (locked)
                </p>
                <p className="text-sm font-semibold">{accountType}</p>
              </div>

              {isPersonal ? (
                <>
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-muted-foreground">
                      First name
                    </span>
                    <input
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      disabled={textUpdatePending}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-60"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-muted-foreground">
                      Last name
                    </span>
                    <input
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      disabled={textUpdatePending}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-60"
                    />
                  </label>

                  <ProfileLocationFields
                    county={county}
                    constituency={constituency}
                    ward={ward}
                    onCountyChange={setCounty}
                    onConstituencyChange={setConstituency}
                    onWardChange={setWard}
                    disabled={textUpdatePending}
                    country={userDetails.country}
                  />
                </>
              ) : (
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-muted-foreground">
                    Company name
                  </span>
                  <input
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    disabled={textUpdatePending}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-60"
                  />
                </label>
              )}

              <div className="rounded-lg border border-border bg-muted/30 px-3 py-2 opacity-80">
                <p className="text-[11px] text-muted-foreground">
                  Nickname (cannot be changed)
                </p>
                <p className="text-sm font-semibold">
                  {userDetails.nickName ?? "—"}
                </p>
              </div>

              <div className="flex gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={() => onOpenChange(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  className="flex-1"
                  disabled={
                    loading || (textUpdatePending && !hasImageChanges())
                  }
                  onClick={() => void handleSave()}
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    "Save"
                  )}
                </Button>
              </div>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
