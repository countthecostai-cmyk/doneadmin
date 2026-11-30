import { signIn } from "@/app/auth/actions";
import { AuthForm } from "@/components/AuthForm";

export const dynamic = "force-dynamic";

export default function SignInPage() {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-sm flex-col justify-center px-5">
      <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="mb-1 text-2xl font-semibold tracking-tight text-neutral-900">Sign in</h1>
        <p className="mb-6 text-sm text-neutral-500">Use your Done admin account.</p>
        <AuthForm mode="sign-in" action={signIn} />
      </div>
    </div>
  );
}
