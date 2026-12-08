# Push-ready checklist

Nothing here has been executed. The repo is staged, committed and unpushed, and it stays that way
until Mo has seen the playable build and the video and said go.

## What is already true in the repo
- `LICENSE` is MIT, and the README's License section points at it.
- `.github/workflows/deploy.yml` builds and deploys `dist/` to GitHub Pages on push to `main`.
- `npm ci && npm run build` produces a static site in `dist/`; `npm test` runs 63 tests; `npx tsc --noEmit` is clean.

## Commands, once approved
```bash
git remote add origin git@github.com:<account>/hold-the-line.git
git branch -M main
git push -u origin main
```
Then in the repository settings: Pages -> Source: GitHub Actions (the workflow needs `contents: read`
and the `github-pages` environment, both already in the file). The demo URL becomes
`https://<account>.github.io/hold-the-line/`, which is the "working demo link" the submission form wants.

## The About panel (set by hand, it is not a file)
- Description: "A two-minute booth game: read the tells, hold the lane, break the last stand."
- License: MIT
- Website: the Pages URL above

## Submission fields this feeds
- Public repo with the licence visible in About.
- Working demo link: the Pages URL.
- Video under three minutes: `/downloads/htl-demo-final.mp4` (91.5 s) -> needs a YouTube upload.
- Methodology write-up: `docs/METHODOLOGY.md`; testing instructions: `docs/TOOLING.md`.
