# Drive sync: okkasaari setup (sumaaru 10 nimishalu)

Idhi okkasaari chesthe chaalu. Tharvatha roju 2 PM ki kotha videos automatic ga website lo vasthayi. `/admin` > Videos lo roju folders chudochu.

**Mundhu:** Chrome lo DTS Google account (portfolio Drive unna account) tho login ayyi undali.

1. **AI key:** https://aistudio.google.com/apikey open cheyyandi > **Create API key** > copy chesi pettukondi.
2. **Script:** https://script.google.com/home/projects/create open cheyyandi. Akkada unna code antha delete chesi, `scripts/drive-sync/Code.gs` lo unna code paste cheyyandi. **Ctrl+S**.
3. Left side **Services** pakkana **+** > **Drive API** > version **v3** > **Add**.
4. Left side **Project Settings** (gear) > **Script properties** > **Add script property**: Property = `GEMINI_API_KEY`, Value = step 1 key > **Save**.
5. **Editor** ki malli vellandi > paina function list lo **setup** select cheyyandi > **Run**. Google window lo mee account > **Advanced** > **Go to ... (unsafe)** > **Allow**.
6. Kindha **Execution log** lo `READY. DRIVE_SYNC_SECRET = ...` vasthundhi. Aa pedda code copy cheyyandi.
7. **Deploy** > **New deployment** > gear > **Web app** > Execute as: **Me**, Who has access: **Anyone** > **Deploy** > **Web app URL** copy cheyyandi. (Secret lekunda evaru vaadaleru.)
8. **Vercel** > `dts-portfolio` project > **Settings** > **Environment Variables**, ivi naalugu add cheyyandi (Production, Sensitive):
   - `DRIVE_SYNC_URL` = step 7 URL
   - `DRIVE_SYNC_SECRET` = step 6 code
   - `GEMINI_API_KEY` = step 1 key
   - `ADMIN_EMAILS` = `/admin` lo ID ga vaade email
9. **Deployments** > paina unna deployment `...` > **Redeploy**.

Keys chat lo, WhatsApp lo, GitHub lo pettakandi.

## For developers
- Code change: paste the new `Code.gs`, then **Deploy > Manage deployments > edit > New version** (the URL stays the same).
- Tests: `node --test tests/drive-sync.test.mjs`. Admin panel without Google: `node tests/video-sync-ui.mjs` (needs a dev server, see its first lines).
- Data = two private files in that account's My Drive, `dts-portfolio-state.json` and `dts-portfolio-search.json`.
