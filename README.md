# Gaming Club V8 • private playtest build
**Start with UPDATE_V8.md for the consolidated upgrade and Telegram setup. V7 upgrade: see UPDATE_V7.md. V6.1 card-visibility rule: see UPDATE_V61.md. Existing V5 installation? See UPDATE_V6.md. Existing V2–V4? Read UPDATE_V5.md first.**

Ludo and Teen Patti with friends. Free virtual points only. No deposits, UPI, payment screenshots, exchange, transfers, cash prizes or withdrawals. Club deductions are an internal statistic. This is original game code and UI. It uses familiar tabletop mechanics.

## पहले अपने कंप्यूटर पर चलाएँ

1. ZIP को पूरा extract करें। Windows पर Python 3.12 और Python launcher installed हों तो Start-Windows.bat चलाएँ। पहली बार dependency download के लिए internet चाहिए।
2. दूसरे सिस्टम पर नीचे दिए commands project folder में चलाएँ।

```sh
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install aiohttp==3.14.5
python demo.py
```

3. http://127.0.0.1:8080 खोलें। एक browser में player1 और दूसरे private window में player2 से लॉगिन करें। दोनों का demo password **local-only-demo** है। player1 से player8 और admin उपलब्ध हैं। हर सामान्य demo player के पास 10,000 मुफ्त points हैं।
4. पहला खिलाड़ी Ludo या Teen Patti पर tap करे और Create room चुने। ऊपर का code दूसरे खिलाड़ी को दें। दूसरा खिलाड़ी Join with code चुने। सभी Ready करें, फिर host Start दबाए। गलत seat count हो तो नई table बनाएँ। Team Up में 4 खिलाड़ी चाहिए।
5. Admin login में Profile → Admin से requests और reports देखें। Wallet से कम से कम 100 मुफ्त points माँगें। Demo की स्थिति demo.db में रहती है। इसे upload न करें। Demo केवल उसी computer पर चलता है। फोन से खेलने के लिए HTTPS server चाहिए।

## Private deployment

Use the contents of this directory as repository root, including Dockerfile, .dockerignore and railway.json. Never publish a local database, backup, token, .env or virtual environment. Use a private repository. This package does not create accounts or deploy itself.

1. Create a Railway project with one Python service from the private repository and one PostgreSQL service. Use one process, one replica, no overlapping deploys. Set a public HTTPS domain. Set the following service variables in the host secret manager and redeploy. No .env loader is included.
2. DATABASE_URL must reference the PostgreSQL connection string. Without it SQLite uses CLUB_DB or club.db, which needs persistent storage. The production container runs as user club. APP_URL must match the exact HTTPS origin in the browser, with no path. ADMIN_PASSWORD is a unique initial secret, 10 to 128 characters, only on first setup. Do not set DEMO. HOST is set by Docker. PORT is read at runtime.
3. For Telegram use a dedicated BotFather bot, no webhook and no other poller. Set BOT_TOKEN and ADMIN_TELEGRAM_ID (the numeric private chat ID of the owner, not a handle) before first initialization. The admin must start the bot. Do not change the owner ID without migrating the existing admin record. The stored login is admin. Login and change the temporary password. A fresh invitee sends /start, waits for approval, signs in as p followed by their Telegram ID, then changes the password. If a message fails use /resetpassword. Keep all credentials private. Without Telegram, create accounts manually via Profile → Admin → New member. Copy temporary credentials securely.
4. Open /health and check for ok. Test registration with two separate accounts and an empty club before inviting others. Add the HTTPS link to the phone home screen through the browser. Online access is required. There is no offline settlement.
5. Optional ICE_SERVERS is JSON containing browser-compatible ICE server entries. Leave blank variables unset. Without STUN/TURN, voice may work only on the same network. Use short-lived credentials only, visible to signed-in players. Mic access is opt-in for each peer. Choose either public Mic or Team mic. Turn the current mic off before switching. There is no audio recording.
6. BACKUP_DIR optionally points to a private writable persistent folder. The worker writes daily JSON snapshots around 23:00 IST if running. Use managed DB backups separately and rehearse restores. Snapshots include live hands, password hashes and IDs. Keep them encrypted with restricted access. Do not serve backups from web/. A restart cancels active paid-in rounds with a full points refund. Pause new matches first.

## Commands

Member commands include /start, /play, /balance, /points 100, /history, /rules, /support message, /invite and /resetpassword. Commands are private-chat only. Some return a menu or a room code. Admin commands include /requests, /approve ID, /approve ID 150, /reject ID, /users, /livegames, /report, /admin, /health, /resetpassword login, /block login, /unblock login, /addpoints login 100, /removepoints login 50 and /broadcast message. The dashboard also supports approval edits, adjustment reversal by transaction ID, maintenance, reset and server-error refunds. Telegram delivery is best effort. The web wallet is the authoritative balance.

## Verification

Run python -m unittest -v from this directory. Tests use disposable local data. Run python ui_fixture.py with Node installed for JS rendering checks and python random_check.py for distribution checks. For an optional real-browser check, install playwright and Chromium separately and set CHROME to the executable. Run smoke.py with the local demo already running and empty accounts. It creates two sessions and changes their demo balances. Do not run it against live data.

Fair play → Export proof saves a JSON receipt. Save a receipt before the roll and one after, then run python verify.py after.json before.json. For cards, compare a receipt before viewing with a later one when your cards are visible. Never share a receipt containing your own private hand. This checks consistency with earlier commitments. It cannot establish that an operator selected a seed impartially, certify the entire hidden deck or prevent friends communicating elsewhere.

## Scope and operational limits

This is a small-club test build. It uses an aiohttp event loop, secure server randomness, a single PostgreSQL or SQLite JSON snapshot and an in-process WebSocket registry. Each change rewrites the snapshot. Ledger and history grow and need archival before larger use. No multi-region, high-availability or external security audit. Admin UI cannot set outcomes or inspect other hands. Infrastructure owners with database access are trusted. Audit entries are not protected against a database owner. The repeat-winner flag is a review prompt only. Eight wins in the last 40 matches for a particular two-player pairing can occur by chance.

Hindi covers navigation and common actions. Some messages, admin controls, logs and prompts remain English. The interface has interactive vector boards, selectable avatars, animated cards, an illustrated dealer, seven Teen Patti variants, detailed resolved-hand results and short generated sound effects. Dealer tips are optional free virtual points only. It does not duplicate any commercial app’s art. Voice, phone installation, OS background behavior, PostgreSQL, Docker/Railway, backups and actual Telegram delivery need staging validation. No claim of production readiness. See RULES.md for specific interpretations.
