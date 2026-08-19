# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

This is the **`.github` repo** for the TrusteeFriend GitHub organization — a special repo name that GitHub uses to host org-wide defaults (the org profile README, default issue templates) alongside a couple of unrelated one-off static assets. It has no build system, package manager, or test suite; everything here is either static config consumed by GitHub itself, or a standalone static HTML page.

## Layout

- `README.md` — repo README.
- `profile/README.md` — the org profile page shown on `github.com/TrusteeFriend`. Edits here change what visitors to the org homepage see.
- `.github/ISSUE_TEMPLATE/*.yaml` — org-wide default issue forms (bug report, task). These are YAML issue-form definitions, not Markdown templates — see GitHub's issue-forms schema if adding fields.
- `scripts/wayfront/gm-assessment/index.html` — a standalone, self-contained static landing page (no external build step). **Not deployed via GitHub Pages** — Pages is disabled at the org level for this repo, so a prior GitHub Pages Actions workflow was deleted as dead (see commit `f901fbf`). The page is hosted on Netlify instead; changes here need to be picked up by whatever Netlify site/deploy points at this path.

## Working in this repo

- There is nothing to build, lint, or test — changes are plain file edits (Markdown, YAML, or the static HTML page).
- When editing `scripts/wayfront/gm-assessment/index.html`, keep it a single self-contained file (inline `<style>`, no external build tooling), consistent with how it's written today.
- Don't reintroduce a GitHub Pages deploy workflow for the `gm-assessment` page without confirming Pages has been re-enabled for this repo at the org/admin level first — it was removed specifically because it could never succeed.
