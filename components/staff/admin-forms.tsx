"use client";

import { useActionState, useState } from "react";
import type { FormResult } from "@/lib/auth/forms";
import {
  createAccountAction,
  createUserAction,
  userAction,
} from "@/lib/services/admin-actions";
import { FormMessage, SubmitButton } from "@/components/auth/form-bits";

const INPUT =
  "h-tap rounded-control border border-border bg-surface px-3 text-base text-ink";
const LABEL = "flex flex-col gap-1 text-sm font-medium";

type Option = { id: string; name: string; accountType: string };

export function CreateAccountForm({ accounts }: { accounts: Option[] }) {
  const [result, action, pending] = useActionState<FormResult, FormData>(
    createAccountAction,
    {},
  );
  const [type, setType] = useState("team");
  const parents = accounts.filter((a) =>
    type === "team"
      ? a.accountType === "brokerage"
      : a.accountType === "organization",
  );
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-3">
      <label className={LABEL}>
        Name
        <input name="name" required maxLength={120} className={INPUT} />
      </label>
      <label className={LABEL}>
        Type
        <select
          name="accountType"
          value={type}
          onChange={(e) => setType(e.target.value)}
          className={INPUT}
        >
          <option value="brokerage">Brokerage</option>
          <option value="team">Team</option>
        </select>
      </label>
      <label className={LABEL}>
        Under
        <select name="parentId" className={INPUT} defaultValue="">
          {type === "brokerage" && (
            <option value="">Nothing (top level)</option>
          )}
          {parents.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </label>
      <div className="sm:col-span-3 flex flex-col gap-2">
        <FormMessage result={result} />
        <SubmitButton pending={pending}>Create</SubmitButton>
      </div>
    </form>
  );
}

export function CreateUserForm({ accounts }: { accounts: Option[] }) {
  const [result, action, pending] = useActionState<FormResult, FormData>(
    createUserAction,
    {},
  );
  const [isTest, setIsTest] = useState(true);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <label className={LABEL}>
        Name
        <input name="fullName" required className={INPUT} />
      </label>
      <label className={LABEL}>
        Email
        <input
          name="email"
          type="email"
          required
          autoComplete="off"
          className={INPUT}
        />
      </label>
      <label className={LABEL}>
        Team or brokerage
        <select name="accountId" className={INPUT} defaultValue="">
          <option value="">None</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} ({a.accountType})
            </option>
          ))}
        </select>
      </label>
      <label className={LABEL}>
        Role
        <select name="role" className={INPUT} defaultValue="member">
          <option value="owner">Owner</option>
          <option value="admin">Admin</option>
          <option value="member">Member</option>
        </select>
      </label>
      <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2">
        <input
          type="checkbox"
          name="isTest"
          checked={isTest}
          onChange={(e) => setIsTest(e.target.checked)}
        />
        Test user (you can set its password, sign in as it, and delete it)
      </label>
      {isTest && (
        <label className={LABEL}>
          Password for the test user
          <input
            name="password"
            type="text"
            minLength={8}
            autoComplete="off"
            className={INPUT}
          />
        </label>
      )}
      <div className="sm:col-span-2 flex flex-col gap-2">
        <FormMessage result={result} />
        <SubmitButton pending={pending}>Create person</SubmitButton>
      </div>
    </form>
  );
}

export type UserRow = {
  id: string;
  email: string;
  isTest: boolean;
  isStaff: boolean;
  suspended: boolean;
  isMe: boolean;
};

function OpButton({
  user,
  op,
  label,
  confirm,
}: {
  user: UserRow;
  op: string;
  label: string;
  confirm?: string;
}) {
  const [result, action, pending] = useActionState<FormResult, FormData>(
    userAction,
    {},
  );
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
      className="inline-flex flex-col"
    >
      <input type="hidden" name="op" value={op} />
      <input type="hidden" name="userId" value={user.id} />
      <input type="hidden" name="email" value={user.email} />
      <button
        type="submit"
        disabled={pending}
        className="rounded-control border border-border px-2 py-1 text-sm hover:bg-surface-muted disabled:opacity-60"
      >
        {pending ? "…" : label}
      </button>
      {result.error && (
        <span className="text-xs text-danger">{result.error}</span>
      )}
      {result.notice && (
        <span className="text-xs text-ink-muted">{result.notice}</span>
      )}
    </form>
  );
}

function PasswordForm({ user }: { user: UserRow }) {
  const [result, action, pending] = useActionState<FormResult, FormData>(
    userAction,
    {},
  );
  return (
    <form action={action} className="inline-flex flex-col">
      <input type="hidden" name="op" value="password" />
      <input type="hidden" name="userId" value={user.id} />
      <span className="inline-flex gap-1">
        <input
          name="password"
          type="text"
          minLength={8}
          required
          placeholder="New password"
          autoComplete="off"
          className="w-32 rounded-control border border-border bg-surface px-2 py-1 text-sm"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-control border border-border px-2 py-1 text-sm hover:bg-surface-muted disabled:opacity-60"
        >
          Set
        </button>
      </span>
      {result.error && (
        <span className="text-xs text-danger">{result.error}</span>
      )}
      {result.notice && (
        <span className="text-xs text-ink-muted">{result.notice}</span>
      )}
    </form>
  );
}

export function UserActions({ user }: { user: UserRow }) {
  if (user.isMe) return <span className="text-sm text-ink-muted">You</span>;
  return (
    <div className="flex flex-wrap items-start gap-2">
      {user.isTest && !user.suspended && (
        <OpButton user={user} op="signin" label="Sign in as" />
      )}
      {user.isTest ? (
        <PasswordForm user={user} />
      ) : (
        <OpButton
          user={user}
          op="reset"
          label="Send password reset"
          confirm={`Email a password reset link to ${user.email}?`}
        />
      )}
      {!user.isStaff &&
        (user.suspended ? (
          <OpButton user={user} op="reactivate" label="Reactivate" />
        ) : (
          <OpButton
            user={user}
            op="suspend"
            label="Suspend"
            confirm={`Suspend ${user.email}? They will not be able to sign in. Their records stay.`}
          />
        ))}
      {user.isTest && (
        <OpButton
          user={user}
          op="retire"
          label="Retire"
          confirm={`Retire test user ${user.email}? They will not be able to sign in and will drop off this list. Their records stay.`}
        />
      )}
    </div>
  );
}
