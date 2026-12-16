"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import {
  requestSignInLink,
  signInWithPassword,
  verifySignInCode,
} from "@/lib/auth/actions";
import { callbackErrorMessage, type FormResult } from "@/lib/auth/forms";
import { Field, FormMessage, SubmitButton } from "./form-bits";

export function SignInForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? "";
  const linkError = callbackErrorMessage(params.get("error"));
  const [result, action, pending] = useActionState<FormResult, FormData>(
    signInWithPassword,
    linkError ? { error: linkError } : {},
  );
  const [linkResult, linkAction, linkPending] = useActionState<
    FormResult,
    FormData
  >(requestSignInLink, {});
  const [codeResult, codeAction, codePending] = useActionState<
    FormResult,
    FormData
  >(verifySignInCode, {});

  return (
    <div className="flex flex-col gap-section">
      <form action={linkAction} className="flex flex-col gap-3">
        <input type="hidden" name="next" value={next} />
        <Field label="Email" name="email" type="email" autoComplete="email" />
        <FormMessage result={linkResult} />
        <SubmitButton pending={linkPending}>
          Email me a sign-in link
        </SubmitButton>
      </form>
      {linkResult.notice ? (
        <form action={codeAction} className="flex flex-col gap-3">
          <input type="hidden" name="next" value={next} />
          <Field label="Email" name="email" type="email" autoComplete="email" />
          <Field
            label="Code from the email"
            name="code"
            type="text"
            autoComplete="one-time-code"
          />
          <FormMessage result={codeResult} />
          <SubmitButton pending={codePending}>Sign in with code</SubmitButton>
        </form>
      ) : null}
      <p className="text-center text-xs text-ink-muted">or use your password</p>
      <form action={action} className="flex flex-col gap-3">
        <input type="hidden" name="next" value={next} />
        <Field label="Email" name="email" type="email" autoComplete="email" />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
        />
        <FormMessage result={result} />
        <SubmitButton pending={pending}>Sign in</SubmitButton>
      </form>
      <Link href="/forgot-password" className="text-sm text-primary">
        Forgot your password?
      </Link>
    </div>
  );
}
