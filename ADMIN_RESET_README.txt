V7 ADMIN RESET PATCH (No Telegram required)

Only upload server.py from this archive to the root of the SAME GitHub branch that Railway deploys. This is based on the V7 source. Do not replace the database or delete any repository files.

1. Ensure no live games are running. Consider a private database backup before deploying.
2. Commit server.py and deploy.
3. In the Railway APPLICATION service (not PostgreSQL) Variables, add:
   ADMIN_RESET_ID = recovery01
   ADMIN_RESET_PASSWORD = a unique temporary password of your own choice, at least 10 characters.
   Keep both secret values out of chat, screenshots, and GitHub.
4. Apply changes and deploy. Wait for the log: Admin password reset completed; remove recovery variables.
5. Sign in with username admin and your new temporary password. Change it immediately.
6. Remove BOTH recovery variables and redeploy. Same request ID cannot reset again, even if the process restarts after you change your password. For a later recovery use a new ID.
No alteration to DATABASE_URL, ADMIN_PASSWORD or other service variables.
53 local tests pass, including reset, forced change, invalidated previous session, unchanged balances/history and no replay. Live deployment and PostgreSQL were not tested. Old active games are refunded on server restart per existing V7 behavior.
