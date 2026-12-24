# Gaming Club V2 • पहले यह पढ़ें

**डिजाइन देखने के लिए** ZIP Extract करके Preview.html को laptop के browser में खोलें। सबसे ऊपर Lobby, Ludo और Teen Patti बटन हैं। ये sample data के साथ उसी frontend के स्क्रीन हैं। Preview से कोई live match नहीं चलेगा। असली local test के लिए README.md में demo.py देखें।

## पहले से चल रहे Railway project को अपडेट करना

1. मैच पूरे होने दें। पुराने GitHub commit का ID नोट करें और अपने Postgres का backup रखें। Server restart पर चालू match cancel होकर उसके free points लौटते हैं। हटाए गए modes के पुराने rooms बंद हो जाएंगे। पुरानी match history और accounts उसी database में रहेंगे।
2. इसी GitHub repository में ZIP के अंदर की फाइलें और पूरा web folder उनके मौजूदा paths पर रखें। GitHub के पहले level पर Dockerfile, engine.py और server.py सीधे दिखने चाहिए। web/atlas.webp सहित web की पूरी सामग्री upload करें। ZIP खुद या कोई .db file upload न करें।
3. सभी बदलाव एक commit में main पर डालें। मौजूदा Railway app service, domain और Postgres ही रखें। APP_URL, DATABASE_URL, ADMIN_PASSWORD और पहले से सेट अन्य variables यथावत रखें। DEMO न लगाएँ। एक ही replica चलाएँ। PostgreSQL advisory lock के कारण पुराना और नया instance एक साथ नहीं चल सकते। अगर logs में Already running दिखे तो पहले पुराने instance को रोककर नया deployment शुरू करें।
4. Deployment के बाद अपने domain पर /health खोलें। ok के बाद Safari में पुराने login से खोलें। जरूरत पर पुरानी tab बंद करके फिर से खोलें। Room share के लिए Invite friends चुनें। सभी खिलाड़ी Ready करें। Host का Start तभी दिखेगा जब आवश्यक सीटें पूरी हों और सब तैयार हों।
5. कोई दिक्कत आए तो पिछला GitHub commit वापस deploy करें। Database को reset न करें।

## Version notes

Only Classic and Team Up are available for new Ludo games. Each die always has six faces. The third consecutive six skips the move. Team and individual point distribution, commissions and exit payouts are unchanged. Teen Patti retains all six variants. See RULES.md for exact behavior. Existing accounts and balances use the V1 schema. V2 has its own artwork and controls. It does not certify parity with another app's rules, timing or visuals.

The included preview has no backend or network gameplay. Its timer is illustrative. The live service uses an actual server deadline. Tested locally with engine and WebSocket checks plus JS rendering with mock DOM inputs. A successful physical-device layout test, staging rollout, voice-network test and live Telegram integration have not been verified. Simple animated SVG, CSS depth and illustrated 3D-style artwork are used. Avatars use member initials. Some labels remain English. Do not use real money.
