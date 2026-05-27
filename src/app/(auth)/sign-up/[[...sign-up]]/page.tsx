import { SignUp } from "@clerk/nextjs";
import { AuthScreenGuard } from "@/components/auth/auth-screen-guard";

export default function SignUpPage() {
  return (
    <AuthScreenGuard>
      <div className="flex min-h-screen items-center justify-center bg-background">
        <SignUp
          routing="path"
          path="/sign-up"
          signInUrl="/sign-in"
          forceRedirectUrl="/"
        />
      </div>
    </AuthScreenGuard>
  );
}
