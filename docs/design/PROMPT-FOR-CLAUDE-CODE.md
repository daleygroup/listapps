Paste this into Claude Code from the listapps repo folder:

Read CLAUDE.md, then docs/design/DESIGN-HANDOFF.md (v3, it replaces v1) and docs/design/design-system/DESIGN-SYSTEM.md. The screens are in docs/design/screens (design reference only: rebuild them in Next.js and Tailwind with the tokens, never copy the template syntax). The design-system folder has the exact tokens.css, theme.css, app registry and logo files to use.

1. Record section 3 of the brief (D-UX-0 to D-UX-9) in docs/DECISIONS.md as APPROVED by Joseph on 2026-12-16, and update CLAUDE.md section 12b to the new build order in D-UX-0.
2. Add section 11 as PENDING decisions.
3. Add the section 9 work items (UX-1 to UX-19) to docs/STATUS.md.
4. Work the list top to bottom. Write proposals 004 to 008 as paperwork and do not write any migration until I approve it in DECISIONS.md. Show me a plan before UX-4, UX-10, UX-13, UX-17 and UX-18.
Keep lint, typecheck, test and build green on every commit.
