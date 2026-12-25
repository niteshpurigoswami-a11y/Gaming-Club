# Gaming Club V6.1 — Teen Patti card visibility

This update changes only completed-hand card visibility, the result display, and accompanying validation.

* Side show: the server compares privately. The comparison does not send either player's cards to the other player or any spectator. The existing winner/loser and pack status remain visible.
* Normal Show, cap Auto Show and accepted All In: the completed result opens every dealt hand, including players who previously packed or left. Results are calculated only from the eligible active players as before. Reveal salts accompany public cards so the original card commitments can be checked.
* Last player standing after others pack (including timeout, exit or low balance): every other dealt hand opens; the sole winner has three card backs and their card values and reveal salt are not sent. The old optional manual reveal button/action is disabled to enforce this rule.
* Server cancellation/refund is not a completed competitive hand and leaves cards private.
* All six existing variants use the same visibility rule. Ludo, scoring, point distributions, timers, room rules and the database schema remain unchanged. Free, nonredeemable points only.

Replace the V6 source package without changing Railway environment variables or the database. Do not deploy during an active game. Preview.html includes separate Showdown and Pack win result views; examples contain images from the actual renderer. Tests: 46 Python suite tests, 273 screen states in both languages, both card orientations, and 10 scripted preview transitions. Real-device Safari/touch testing remains outstanding.
