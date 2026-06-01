"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth, useUser } from "@clerk/nextjs";
import { Camera, Loader2, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import axios from "axios";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { uploadProfileImage } from "@/lib/media-upload";
import {
  formatProfileCountdown,
  isProfileUpdatePending,
  PROFILE_UPDATE_DELAY_LABEL,
} from "@/lib/profile-update";
import { useUserStore } from "@/stores/userStore";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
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

export function EditProfileDialog({
  open,
  onOpenChange,
  userDetails,
  onUpdated,
}: Props) {
  const { user } = useUser();
  const { getToken } = useAuth();
  const setUserDetails = useUserStore((s) => s.setUserDetails);
  const updateUserDetails = useUserStore((s) => s.updateUserDetails);

  const [loading, setLoading] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [countdown, setCountdown] = useState<string | null>(null);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [imagePreview, setImagePreview] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const prevOpenRef = useRef(false);

  const accountType = userDetails.accountType ?? "Personal Account";
  const isPersonal = accountType === "Personal Account";
  const updatePending = isProfileUpdatePending(userDetails);

  useEffect(() => {
    if (!open) {
      setCountdown(null);
      return;
    }
    const tick = () => setCountdown(formatProfileCountdown(userDetails));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [userDetails, open]);

  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    prevOpenRef.current = open;

    if (!justOpened) return;

    setFirstName(userDetails.pendingFirstName ?? userDetails.firstName ?? "");
    setLastName(userDetails.pendingLastName ?? userDetails.lastName ?? "");
    setCompanyName(
      userDetails.pendingCompanyName ?? userDetails.companyName ?? "",
    );
    setImagePreview(userDetails.pendingImage ?? userDetails.image ?? "");
    setImageFile(null);
  }, [open, userDetails]);

  const displayName =
    `${userDetails.firstName ?? ""} ${userDetails.lastName ?? ""}`.trim() ||
    userDetails.companyName ||
    "Member";

  const pickImage = (file: File | undefined) => {
    if (!file || updatePending) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleSave = async (): Promise<boolean> => {
    if (updatePending) {
      toast.message("Update already scheduled", {
        description: `Your profile goes live in ${countdown ?? PROFILE_UPDATE_DELAY_LABEL}.`,
      });
      return false;
    }

    try {
      setLoading(true);

      let finalImage = imagePreview;
      if (imageFile) {
        const uploaded = await uploadProfileImage(imageFile);
        if (!uploaded) {
          toast.error("Upload failed", {
            description: "Could not upload your profile photo. Please try again.",
          });
          return false;
        }
        finalImage = uploaded;
      } else if (
        imagePreview &&
        (imagePreview.startsWith("blob:") || imagePreview.startsWith("data:"))
      ) {
        const uploaded = await uploadProfileImage(imagePreview);
        if (!uploaded) {
          toast.error("Upload failed", {
            description: "Could not upload your profile photo. Please try again.",
          });
          return false;
        }
        finalImage = uploaded;
      }

      const payload = {
        clerkId: user?.id,
        email: user?.primaryEmailAddress?.emailAddress,
        firstName: isPersonal ? firstName.trim() : "",
        lastName: isPersonal ? lastName.trim() : "",
        companyName: !isPersonal ? companyName.trim() : "",
        image: finalImage,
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
        const mergedUser: AppUser = {
          ...savedUser,
          pendingImage: savedUser.pendingImage || finalImage || savedUser.image,
          pendingFirstName:
            savedUser.pendingFirstName ??
            (isPersonal ? firstName.trim() : undefined),
          pendingLastName:
            savedUser.pendingLastName ??
            (isPersonal ? lastName.trim() : undefined),
          pendingCompanyName:
            savedUser.pendingCompanyName ??
            (!isPersonal ? companyName.trim() : undefined),
        };
        setUserDetails(mergedUser);
        setImagePreview(mergedUser.pendingImage ?? mergedUser.image ?? "");
        setImageFile(null);
        onUpdated?.(mergedUser);
      } else {
        updateUserDetails({
          pendingImage: finalImage,
          pendingFirstName: isPersonal ? firstName.trim() : undefined,
          pendingLastName: isPersonal ? lastName.trim() : undefined,
          pendingCompanyName: !isPersonal ? companyName.trim() : undefined,
          profileUpdateAt: new Date(Date.now() + 60_000).toISOString(),
        });
        setImagePreview(finalImage);
        setImageFile(null);
      }

      toast.success("Update scheduled", {
        description: `Your profile changes will be visible after ${PROFILE_UPDATE_DELAY_LABEL}.`,
      });

      return true;
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        const data = err.response?.data as CreateUserResponse & {
          message?: string;
        };
        if (data?.user) {
          const mergedUser: AppUser = {
            ...data.user,
            pendingImage: data.user.pendingImage || finalImage || data.user.image,
          };
          setUserDetails(mergedUser);
          setImagePreview(mergedUser.pendingImage ?? mergedUser.image ?? "");
          onUpdated?.(mergedUser);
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
      return false;
    } finally {
      setLoading(false);
    }
  };

  const openConfirm = () => {
    if (updatePending) {
      toast.message("Please wait", {
        description: `A profile update is already pending (${countdown ?? PROFILE_UPDATE_DELAY_LABEL}).`,
      });
      return;
    }
    setConfirmOpen(true);
  };

  return (
    <>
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
              {updatePending && countdown ? (
                <div className="rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-center">
                  <p className="text-sm font-semibold">Update scheduled</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Your new profile will be visible in
                  </p>
                  <p className="mt-1 font-mono text-xl font-extrabold text-primary">
                    {countdown}
                  </p>
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    You can submit another change after this update goes live.
                  </p>
                </div>
              ) : (
                <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  Changes take up to {PROFILE_UPDATE_DELAY_LABEL} to appear
                  publicly after you confirm.
                </p>
              )}

              <div className="flex flex-col items-center gap-2">
                <label
                  className={
                    updatePending
                      ? "cursor-not-allowed opacity-60"
                      : "cursor-pointer"
                  }
                >
                  <Avatar className="h-24 w-24 border-2 border-border">
                    <AvatarImage src={imagePreview} alt={displayName} />
                    <AvatarFallback className="text-2xl">
                      {displayName[0]?.toUpperCase() ?? "?"}
                    </AvatarFallback>
                  </Avatar>
                  <span className="mt-2 flex items-center justify-center gap-1 text-xs text-muted-foreground">
                    <Camera className="h-3.5 w-3.5" />
                    {updatePending
                      ? "Photo locked until update goes live"
                      : "Change photo"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={updatePending}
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
                      disabled={updatePending}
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
                      disabled={updatePending}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-60"
                    />
                  </label>
                </>
              ) : (
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-muted-foreground">
                    Company name
                  </span>
                  <input
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    disabled={updatePending}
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
                  disabled={updatePending || loading}
                  onClick={openConfirm}
                >
                  {updatePending ? "Update pending" : "Update"}
                </Button>
              </div>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <Dialog.Root open={confirmOpen} onOpenChange={setConfirmOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/70" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[60] w-full max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-5 shadow-2xl outline-none">
            <Dialog.Title className="text-center text-lg font-bold">
              Confirm update
            </Dialog.Title>
            <Dialog.Description className="mt-2 text-center text-sm text-muted-foreground">
              Your profile update will be visible to everyone after{" "}
              {PROFILE_UPDATE_DELAY_LABEL}. Until then, your current public
              profile stays the same.
            </Dialog.Description>
            <div className="mt-5 flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => setConfirmOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className="flex-1"
                disabled={loading}
                onClick={async () => {
                  const ok = await handleSave();
                  setConfirmOpen(false);
                  if (ok) onOpenChange(false);
                }}
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Schedule update"
                )}
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
