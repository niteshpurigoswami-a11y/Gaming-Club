# Gaming Club V8 — consolidated private playtest build
This full package replaces the previously separate V7 admin recovery and logout patches. Original Ludo and Teen Patti game code, seven variants, payouts, UI assets and free non-redeemable points rules are retained. No bots, funding, cash redemption, payment processing, screenshot payment verification or purchased points. Admin menu is for free points only.

## What V8 adds
- 8-character random alphanumeric temporary member passwords; mandatory permanent password of 10–128 characters. Admin Telegram reset uses 12 characters. Existing password hashes remain valid.
- Admin can add (min 100) and subtract available points while a member is online, offline, in a lobby or in an active match. No negative balance or deduction of committed pot. Ledger actions and audit log persist. Game settlement rules unchanged. A player with insufficient free balance for future calls may auto-pack under existing rules.
- Web admin totals, game-wise club deductions, tips, player statuses, ID search, separate Add/Less controls, manual account creation, session invalidation and existing reports/reversal/refund/maintenance controls.
- Logout clears the session and browser cookie. Invalid or expired sessions stop reconnecting. Ordinary network interruption still reconnects.
- Admin recovery through two private deployment variables remains supported. Advisory-lock startup has a bounded retry; run one replica and avoid overlapping deployments. Existing active matches refund under V7 restart behavior.
- Telegram private admin menu: /admin, Add/Less points, select player IDs and balance (10 per page), search ID, enter amount, confirm; operation nonce prevents duplicate confirmation. /add member 100, /less member 25, /balance member are shortcuts. Member registration /start with Allow/Deny, point requests /points 100 with Allow/Deny and duplicate protection, new member account, reset, report, online, live games. Existing legacy commands remain. New Telegram registrations are linked to their chat; preexisting manually created members do not automatically link to Telegram accounts. Only the configured private owner chat has admin rights. No payment screenshots accepted or payment processing implemented.

## Upgrade (GitHub -> Railway)
1. Pause gameplay and wait for hands/matches to settle. Export a private database backup if data matters.
2. Extract ZIP. Upload project files to a new branch or the existing deployment branch at repository root; keep the web/ subfolder as is. Include Dockerfile, railway.json and .dockerignore. Do not upload the ZIP itself, local database, tokens or .env.
3. Deploy the same Railway application service with its existing DATABASE_URL, APP_URL, ADMIN_PASSWORD and other variables. Do not recreate PostgreSQL. No reset variables required.
4. Wait for Deployment Active and /health to return ok. Hard-refresh front end and verify login, logout, admin dashboard, available balance credit/debit and games with test accounts.

## Telegram setup (actual bot must be created by the owner)
A. Open Telegram -> official verified @BotFather. Send /newbot; choose display name Gaming Club and a unique username ending in bot. BotFather sends a private token. Do not post token in chat or GitHub.
B. In Railway application service Variables add BOT_TOKEN with the token. Make sure APP_URL is the exact current HTTPS origin (no trailing slash required). Deploy. If ADMIN_TELEGRAM_ID was not yet set, bot enters setup mode, no registration or admin changes possible.
C. Open the new bot in your own private Telegram account, press Start, send /whoami. The bot returns your numeric private chat ID. Copy ONLY that number into Railway ADMIN_TELEGRAM_ID. Do not use a username or telephone number. Re-deploy.
D. In your private bot chat send /admin. Verify the menu, select a test player, add 100 free points, less 25, then check balance. Request 100 points from a separate Telegram account; test registration approval before request approval, then deny another request. Verify duplicate Allow does not credit again. Do not change owner ID without reviewing existing binding. If token exposed, revoke it with BotFather and update Railway.
E. Telegram credentials are delivered in private chats; first-login password change is mandatory. Account creation via admin menu returns the temporary password to admin for secure individual sharing. Telegram delivery and actual production Railway/Postgres remain to be tested after configuration.

## Scope and limitations
This consolidated build implements the selected operational admin features above, not every earlier brainstorm (no sub-admin/2FA, editable game commission, tournaments, automatic payments, cash wallet, CSV exports or physical-device QA). The wallet is free, non-redeemable virtual points only. No exact proprietary app interface copied. Source + tests included. This is not certified production readiness.
