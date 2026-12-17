# Proposal 004: Which apps are open, and turning Pulse and Trakkt on (UX-3)

**Status:** PENDING Joseph's approval (decision D-023 in `docs/DECISIONS.md`)
**Written:** 2026-12-16, live session, from Design Handoff v3 section 8.1
**Scope:** data changes only (rows in `applications` and `subscriptions`). No table or column changes.

---

## Part 1: The problem (checked on the development database, 2026-12-16)

- The app list says Openly, ListVault and Curb are **available** and Pulse and Trakkt are **coming soon**. That is backwards: Pulse and Trakkt are the apps that work, and the other three are empty placeholders.
- No account has a subscription to any app. So the app switcher has nothing to offer, and nothing can check "is this app on your account" yet.
- Stash has no row at all.

## Part 2: The change, in business terms

1. **Pulse and Trakkt: available.** Openly, ListVault and Curb: coming soon (shown dimmed in the switcher with "Coming soon", not hidden). Reach, Ops, Atlas stay coming soon. Add Stash as coming soon, listed after Ops.
2. **The Daley Group gets Pulse and Trakkt turned on** as active subscriptions with no price and no billing (there is no billing yet). This is what makes the two apps show in the switcher and lets each app's pages check that the app is on the account.
3. **Order in the switcher** follows the build order (D-UX-0): Pulse, Trakkt, ListVault, Reach, Openly, Curb, Ops, Stash, Atlas.
4. After this, every app's pages check the app is on the account and show "Not on your account" otherwise (UX-7, second half). Staff are not blocked.

## Part 3: Questions for Joseph

1. Approve the statuses and order above? Recommendation: yes.
2. Turn on Pulse and Trakkt for The Daley Group, free, until billing exists? Recommendation: yes. Nobody else has an account yet.

## Part 4: Technical detail (written only after approval)

- Migration `00NN_application_statuses` (next free number): `update applications set status, sort_order` by slug; `insert ... ('stash', 'Stash', 'coming_soon', 8) on conflict (slug) do nothing`. Down migration restores the previous statuses and order and removes the Stash row.
- The Daley Group's subscriptions are a one-off data step (not in the migration, so no customer is named in code), looked up by the seed slug `the-daley-group`.
- `getShellView` keeps coming-soon apps (dimmed, no link) instead of dropping them.
