import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, KeyRound } from "lucide-react";
import { AuthGardenLayout } from "@frontend/authentication/AuthGardenLayout";

export const ForgotPasswordPage: React.FC = () => {
  return (
    <AuthGardenLayout
      subtitle="Read differently. Understand deeply. Learn confidently."
      heading="Account recovery help"
      description="Password reset guidance for your LEXI BLOOM account."
      footer={
        <div className="flex items-center justify-between text-sm text-[#4B5B61]">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 font-semibold text-[#2A665D] hover:text-[#1D4E47] underline decoration-[#A8CBBE] underline-offset-4"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to Sign in
          </Link>
          <Link
            to="/register"
            className="font-semibold text-[#5B4B7A] hover:text-[#3E3159] hover:underline underline-offset-4"
          >
            Create new account
          </Link>
        </div>
      }
    >
      <div className="rounded-2xl border border-[#D8CCB9] bg-[#FFFDF8]/90 p-4 space-y-2.5 text-sm text-[#37484D]">
        <p className="font-semibold text-[#18383E] flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-[#5B4B7A]" aria-hidden="true" />
          Self-service email reset is not configured here
        </p>
        <p className="leading-relaxed">
          This local LEXI BLOOM deployment does not currently connect to an
          outbound email reset service. If you forgot your password, ask your
          workspace administrator to reset your credentials or register a fresh
          student account.
        </p>
      </div>
    </AuthGardenLayout>
  );
};
