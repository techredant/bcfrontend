"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth, useUser } from "@/providers/auth-provider";
import { AlertCircle, Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { PoliticalPalette } from "@/constants/political-theme";
import { apiPost } from "@/lib/api";
import { uploadProfileImage } from "@/lib/media-upload";
import { ACCOUNT_TYPE_OPTIONS } from "@/lib/onboarding";
import { useUserStore } from "@/stores/userStore";
import type { AppUser } from "@/types/user";

type CreateUserResponse = {
  success?: boolean;
  user?: AppUser;
};

function FieldLabel({ children }: { children: string }) {
  return (
    <label className="mb-1.5 block text-sm font-semibold text-foreground">
      {children}
    </label>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-500">
      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
      {message}
    </p>
  );
}

const inputClassName =
  "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20";

export default function OnboardingNamePage() {
  const router = useRouter();
  const { user } = useUser();
  const { getToken } = useAuth();
  const setUserDetails = useUserStore((s) => s.setUserDetails);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(false);
  const [accountType, setAccountType] = useState<string>(
    ACCOUNT_TYPE_OPTIONS[0],
  );
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [nickName, setNickName] = useState("");
  const [imagePreview, setImagePreview] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [errors, setErrors] = useState({
    firstName: "",
    lastName: "",
    nickName: "",
    companyName: "",
    submit: "",
  });

  const isPersonal = accountType === "Personal Account";

  useEffect(() => {
    if (user?.imageUrl && !imageFile) {
      setImagePreview(user.imageUrl);
    }
  }, [user?.imageUrl, imageFile]);

  const displayInitials = useMemo(() => {
    if (isPersonal) {
      return `${firstName.charAt(0)}${lastName.charAt(0)}`.trim() || "BC";
    }
    return companyName.slice(0, 2).toUpperCase() || "BC";
  }, [companyName, firstName, isPersonal, lastName]);

  const pickImage = (file: File | undefined) => {
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const validate = () => {
    const nextErrors = {
      firstName: "",
      lastName: "",
      nickName: "",
      companyName: "",
      submit: "",
    };
    let valid = true;

    if (isPersonal) {
      if (!firstName.trim()) {
        nextErrors.firstName = "First name is required";
        valid = false;
      }
      if (!lastName.trim()) {
        nextErrors.lastName = "Last name is required";
        valid = false;
      }
    } else if (!companyName.trim()) {
      nextErrors.companyName = "Organization name is required";
      valid = false;
    }

    if (!nickName.trim()) {
      nextErrors.nickName = "Handle is required";
      valid = false;
    }

    setErrors(nextErrors);
    return valid;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!validate() || !user?.id) return;

    setLoading(true);
    setErrors((prev) => ({ ...prev, submit: "" }));

    try {
      let finalImage = user.imageUrl ?? "";

      if (imageFile) {
        const uploaded = await uploadProfileImage(imageFile);
        if (!uploaded) {
          setErrors((prev) => ({
            ...prev,
            submit: "Could not upload your profile photo. Please try again.",
          }));
          return;
        }
        finalImage = uploaded;
      } else if (imagePreview) {
        finalImage = imagePreview;
      }

      const formattedNickName = nickName.startsWith("@")
        ? nickName.trim()
        : `@${nickName.trim()}`;

      const payload = {
        clerkId: user.id,
        email: user.primaryEmailAddress?.emailAddress || "",
        firstName: isPersonal ? firstName.trim() : "",
        lastName: isPersonal ? lastName.trim() : "",
        companyName: !isPersonal ? companyName.trim() : "",
        nickName: formattedNickName,
        image: finalImage,
        accountType,
      };

      const token = await getToken();
      const res = await apiPost<CreateUserResponse>(
        "/api/users/create-user",
        payload,
        token,
      );

      if (!res.success && !res.user) {
        setErrors((prev) => ({
          ...prev,
          submit: "Failed to save profile. Please try again.",
        }));
        return;
      }

      if (res.user) {
        setUserDetails(res.user);
      }

      await user.update({
        unsafeMetadata: {
          ...user.unsafeMetadata,
          myAccountType: accountType,
          hasCompletedName: true,
          onboardingComplete: !isPersonal,
        },
      });

      if (isPersonal) {
        router.replace("/onboarding/location");
      } else {
        router.replace("/home");
      }
    } catch (err) {
      console.error(err);
      setErrors((prev) => ({
        ...prev,
        submit: "Failed to save profile. Please try again.",
      }));
      toast.error("Could not save profile");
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
          Step 1 of 2
        </span>
        <h1 className="mt-4 text-3xl font-black tracking-tight">
          Set up your profile
        </h1>
        <p className="mt-2 max-w-xl text-sm text-white/75">
          Tell the community who you are. You can update this later in settings.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="mx-auto -mt-6 w-full max-w-2xl rounded-t-3xl border border-border bg-card px-6 py-8 shadow-sm"
      >
        <div className="flex flex-col items-center">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="group relative"
          >
            <Avatar className="h-24 w-24 border-2 border-border">
              <AvatarImage src={imagePreview} alt="Profile preview" />
              <AvatarFallback>{displayInitials}</AvatarFallback>
            </Avatar>
            <span className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground shadow">
              <Camera className="h-4 w-4" />
            </span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => pickImage(event.target.files?.[0])}
          />
          <p className="mt-3 text-xs text-muted-foreground">
            Add a profile photo
          </p>
        </div>

        <div className="mt-8 space-y-5">
          <div>
            <FieldLabel>Account type</FieldLabel>
            <select
              value={accountType}
              onChange={(event) => setAccountType(event.target.value)}
              className={inputClassName}
            >
              {ACCOUNT_TYPE_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          {isPersonal ? (
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <FieldLabel>First name</FieldLabel>
                <input
                  value={firstName}
                  onChange={(event) => setFirstName(event.target.value)}
                  className={inputClassName}
                  placeholder="Jane"
                />
                <FieldError message={errors.firstName} />
              </div>
              <div>
                <FieldLabel>Last name</FieldLabel>
                <input
                  value={lastName}
                  onChange={(event) => setLastName(event.target.value)}
                  className={inputClassName}
                  placeholder="Doe"
                />
                <FieldError message={errors.lastName} />
              </div>
            </div>
          ) : (
            <div>
              <FieldLabel>Organization name</FieldLabel>
              <input
                value={companyName}
                onChange={(event) => setCompanyName(event.target.value)}
                className={inputClassName}
                placeholder="Your organization"
              />
              <FieldError message={errors.companyName} />
            </div>
          )}

          <div>
            <FieldLabel>Handle</FieldLabel>
            <input
              value={nickName}
              onChange={(event) => setNickName(event.target.value)}
              className={inputClassName}
              placeholder="@username"
            />
            <FieldError message={errors.nickName} />
          </div>
        </div>

        <FieldError message={errors.submit} />

        <Button type="submit" disabled={loading} className="mt-8 w-full">
          {loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving profile...
            </>
          ) : (
            "Continue"
          )}
        </Button>
      </form>
    </div>
  );
}
