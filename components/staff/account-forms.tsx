"use client";

import { useActionState } from "react";
import type { FormResult } from "@/lib/auth/forms";
import {
  membershipAction,
  updateAccountAction,
  userAction,
} from "@/lib/services/admin-actions";
import { FormMessage, SubmitButton } from "@/components/auth/form-bits";

const INPUT =
  "h-tap w-full rounded-control border border-border bg-surface px-3 text-base text-ink disabled:bg-surface-muted";
const LABEL = "flex flex-col gap-1 text-sm font-semibold";

const ZONES = [
  ["America/New_York", "Eastern (New York)"],
  ["America/Chicago", "Central (Chicago)"],
  ["America/Denver", "Mountain (Denver)"],
  ["America/Phoenix", "Arizona (Phoenix)"],
  ["America/Los_Angeles", "Pacific (Los Angeles)"],
  ["America/Anchorage", "Alaska (Anchorage)"],
  ["Pacific/Honolulu", "Hawaii (Honolulu)"],
] as const;

export interface EditableAccount {
  id: string;
  name: string;
  timezone: string;
  status: string;
  phone: string | null;
  email: string | null;
  websiteUrl: string | null;
}

/** AD-2 Overview: the fields staff may change today. */
export function AccountDetailsForm({
  account,
  canEdit,
}: {
  account: EditableAccount;
  canEdit: boolean;
}) {
  const [result, action, pending] = useActionState<FormResult, FormData>(
    updateAccountAction,
    {},
  );
  const zones = ZONES.some(([z]) => z === account.timezone)
    ? ZONES
    : [...ZONES, [account.timezone, account.timezone] as const];
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="accountId" value={account.id} />
      <fieldset disabled={!canEdit} className="contents">
        <label className={`${LABEL} sm:col-span-2`}>
          Name
          <input
            name="name"
            required
            maxLength={120}
            defaultValue={account.name}
            className={INPUT}
          />
        </label>
        <label className={LABEL}>
          Time zone
          <select
            name="timezone"
            defaultValue={account.timezone}
            className={INPUT}
          >
            {zones.map(([z, label]) => (
              <option key={z} value={z}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className={LABEL}>
          Status
          <select name="status" defaultValue={account.status} className={INPUT}>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="closed">Closed</option>
          </select>
        </label>
        <label className={LABEL}>
          Phone
          <input
            name="phone"
            type="tel"
            defaultValue={account.phone ?? ""}
            className={INPUT}
          />
        </label>
        <label className={LABEL}>
          Email
          <input
            name="email"
            type="email"
            defaultValue={account.email ?? ""}
            className={INPUT}
          />
        </label>
        <label className={`${LABEL} sm:col-span-2`}>
          Website
          <input
            name="websiteUrl"
            type="url"
            placeholder="https://"
            defaultValue={account.websiteUrl ?? ""}
            className={INPUT}
          />
        </label>
      </fieldset>
      {canEdit ? (
        <div className="flex flex-col gap-2 sm:col-span-2">
          <FormMessage result={result} />
          <SubmitButton pending={pending}>Save changes</SubmitButton>
        </div>
      ) : (
        <p className="text-sm text-ink-muted sm:col-span-2">
          Only the ListApps Owner and Superadmins can change accounts.
        </p>
      )}
    </form>
  );
}

export interface PersonRow {
  membershipId: string;
  userId: string | null;
  name: string | null;
  email: string;
  role: string;
  brokerOfRecord: boolean;
  status: string;
}

/** AD-2 People: role, broker of record, reset password, remove. */
export function PersonRowForms({
  person,
  canEdit,
  isMe,
}: {
  person: PersonRow;
  canEdit: boolean;
  isMe: boolean;
}) {
  const [roleResult, roleAction, rolePending] = useActionState<
    FormResult,
    FormData
  >(membershipAction, {});
  const [resetResult, resetAction, resetPending] = useActionState<
    FormResult,
    FormData
  >(userAction, {});
  const [removeResult, removeAction, removePending] = useActionState<
    FormResult,
    FormData
  >(membershipAction, {});
  const label = person.name ?? person.email;
  return (
    <div className="flex flex-col gap-3 p-3">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-bold">{label}</span>
        {person.name && (
          <span className="text-sm text-ink-muted">{person.email}</span>
        )}
        {person.status === "invited" && (
          <span className="rounded-full bg-surface-muted px-2 py-0.5 text-xs font-bold text-ink-soft">
            Invited
          </span>
        )}
      </div>
      {canEdit ? (
        <>
          <form action={roleAction} className="flex flex-wrap items-end gap-3">
            <input
              type="hidden"
              name="membershipId"
              value={person.membershipId}
            />
            <label className={LABEL}>
              Role here
              <select
                name="role"
                defaultValue={person.role}
                className="h-tap rounded-control border border-border bg-surface px-3 text-base"
              >
                <option value="owner">Owner</option>
                <option value="admin">Admin</option>
                <option value="member">Member</option>
              </select>
            </label>
            <label className="flex min-h-tap items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                name="brokerOfRecord"
                defaultChecked={person.brokerOfRecord}
                className="h-5 w-5"
              />
              Broker of record
            </label>
            <SubmitButton pending={rolePending}>Save role</SubmitButton>
          </form>
          <FormMessage result={roleResult} />
          <div className="flex flex-wrap gap-2">
            {person.userId && (
              <form action={resetAction}>
                <input type="hidden" name="op" value="reset" />
                <input type="hidden" name="email" value={person.email} />
                <button
                  disabled={resetPending}
                  className="min-h-tap rounded-control border border-border-strong px-3 text-sm font-semibold text-ink-soft hover:bg-surface-muted"
                >
                  Send password reset
                </button>
              </form>
            )}
            {!isMe && (
              <form
                action={removeAction}
                onSubmit={(e) => {
                  if (
                    !window.confirm(
                      `Remove ${label} from this account? Their access here ends now. Their contacts stay with them, and a hand-off list goes to the person above them.`,
                    )
                  )
                    e.preventDefault();
                }}
              >
                <input type="hidden" name="op" value="remove" />
                <input
                  type="hidden"
                  name="membershipId"
                  value={person.membershipId}
                />
                <button
                  disabled={removePending}
                  className="min-h-tap rounded-control border border-danger px-3 text-sm font-semibold text-danger hover:bg-danger/10"
                >
                  Remove
                </button>
              </form>
            )}
          </div>
          <FormMessage result={resetResult} />
          <FormMessage result={removeResult} />
        </>
      ) : (
        <p className="text-sm text-ink-soft">
          {person.role[0].toUpperCase() + person.role.slice(1)}
          {person.brokerOfRecord ? " · Broker of record" : ""}
        </p>
      )}
    </div>
  );
}
