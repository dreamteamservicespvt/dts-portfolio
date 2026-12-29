# Video sync: team Drive -> /ads/videos (founder OK 29 Dec 2026)

**Ask:** one "Sync videos" button in portfolio /admin (never in DTS OS), progress bar (done / left), automatic run every day at 2 PM, newest first, metadata per video, semantic search. One step for the founder.

**Changed by the founder, 29 Dec evening:** no button and no approval step; daily at 2 PM by itself; /admin shows a folder per day; a run that stops goes on by itself.

## What the real Drive showed (29 Dec)
- Every member folder sits under ONE folder, "ADS FROM THE TRACKING WEBISTE", owned by the DTS account.
- File names are free text (`up.mp4`, `cab.mp4`, `Dec 31`): 0 of 25 recent ones carry the OS job id, and OS jobs have no business type. So details come from the video's own picture, not from DTS OS. No OS code, keys or data are touched.
- Team files are "anyone with the link = EDITOR". Their ids must never reach the public site. The sync makes a view-only copy in the DTS "portfolio" category folder (as the first 2,096 were made) and publishes only that copy's id.

## Shape
- `scripts/drive-sync/Code.gs`: Apps Script in the DTS Google account. Finds, reads, copies, stores. Two private JSON files in My Drive (state, search). Triggers: `daily` 2 PM IST (Google runs it within about 15 min), `tick` every 10 min (finishes a run after the page is closed; fills search data for old videos).
- `api/sync.ts` (admin only, Firebase ID token), `api/videos.ts` (public list), `api/search.ts` (public search). Env: `DRIVE_SYNC_URL`, `DRIVE_SYNC_SECRET`, `GEMINI_API_KEY`.
- `src/components/admin/VideoSync.tsx`: next sync time, bar, a folder per day, hide, change type; a type list only for videos without a picture.
- Site: bundled `videos.json` + `/api/videos`; if the API fails the 2,096 still show.

## Rules
- Personal wishes: never shown. Unsure: goes on the site, /admin can hide it. Same file twice (md5) or the same ad exported again (same length + same client or file name): once.
- A file named with a future date (`Jan 3`) is a client post not out yet: held until that date.
- No phone numbers or people's names in descriptions. The repo is public: no secret or team folder id in it.

## Later
Own Google-indexable page per video (VideoObject + video sitemap).
