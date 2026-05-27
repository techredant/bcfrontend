import { SignIn } from "@clerk/nextjs";
import { AuthScreenGuard } from "@/components/auth/auth-screen-guard";

export default function SignInPage() {
  return (
    <AuthScreenGuard>
      <div className="flex min-h-screen items-center justify-center bg-background">
        <SignIn
          routing="path"
          path="/sign-in"
          signUpUrl="/sign-up"
          forceRedirectUrl="/"
        />
      </div>
    </AuthScreenGuard>
  );
}
