# Gaming Club V5 • पहले यह पढ़ें

**डिजाइन देखने के लिए** ZIP Extract करके Preview.html को laptop के browser में खोलें। सबसे ऊपर Lobby, Ludo, Teen Patti, Teams और Result बटन हैं। ये sample data के साथ उसी frontend के स्क्रीन हैं। Ludo/Teams में पासे और गोटी पर टैप करें। Teen Patti में See Cards, Blind, Chaal, Side Show और Pack का अभ्यास करें। यह scripted offline अभ्यास है, live match नहीं। असली local test के लिए README.md में demo.py देखें।

## पहले से चल रहे Railway project को अपडेट करना

1. मैच पूरे होने दें। पुराने GitHub commit का ID नोट करें और अपने Postgres का backup रखें। Server restart पर चालू match cancel होकर उसके free points लौटते हैं। हटाए गए modes के पुराने rooms बंद हो जाएंगे। पुरानी match history और accounts उसी database में रहेंगे।
2. इसी GitHub repository में ZIP के अंदर की फाइलें और पूरा web folder उनके मौजूदा paths पर रखें। GitHub के पहले level पर Dockerfile, engine.py और server.py सीधे दिखने चाहिए। web/felt.webp, web/arena.js, web/faces.jpg, web/win.mp3, web/atlas.webp सहित web की पूरी सामग्री upload करें। ZIP खुद या कोई .db file upload न करें।
3. सभी बदलाव एक commit में main पर डालें। मौजूदा Railway app service, domain और Postgres ही रखें। APP_URL, DATABASE_URL, ADMIN_PASSWORD और पहले से सेट अन्य variables यथावत रखें। DEMO न लगाएँ। एक ही replica चलाएँ। PostgreSQL advisory lock के कारण पुराना और नया instance एक साथ नहीं चल सकते। अगर logs में Already running दिखे तो पहले पुराने instance को रोककर नया deployment शुरू करें।
4. Deployment के बाद अपने domain पर /health खोलें। ok के बाद Safari में पुराने login से खोलें। जरूरत पर पुरानी tab बंद करके फिर से खोलें। Room share के लिए Invite friends चुनें। सभी खिलाड़ी Ready करें। Host का Start तभी दिखेगा जब आवश्यक सीटें पूरी हों और सब तैयार हों।
5. कोई दिक्कत आए तो पिछला GitHub commit वापस deploy करें। Database को reset न करें।

## इस release में

दोनों गेम, सभी जरूरी server files और नया frontend इसी ZIP में हैं। कोई पिछली ZIP लगाने की जरूरत नहीं है। Points केवल खेल के लिए हैं। V5 में दो भाषाओं में controls, नया room और result layout, Team Up में साथी के नाम के साथ चाल, गोटियों का रास्ते पर चलना, कार्ड टेबल की नई artwork और All In की अधिकतम रकम शामिल हैं। कम balance पर auto-pack होने के बाद भी अगला खिलाड़ी तीन Blind के बाद Seen होगा।

## Gameplay V5
- अलग-अलग seats के पास उनका dice और पिछला roll दिखाई देगा। सिर्फ current controller का dice playable है।
- एक ही legal move हो तो server अपने आप गोटी चलाता है। यदि सभी legal choices घर में बंद समान गोटियाँ हैं, तो पहली गोटी खुलती है। 6 आने पर नई और खुली गोटी दोनों उपलब्ध हों तो खिलाड़ी चुनता है।
- एक से अधिक valid choices पर सीधे highlighted गोटी या नीचे उसका number tap करें। Dice और गोटी animation के बीच duplicate action से सुरक्षा है।
- Teen Patti में अपने बंद पत्तों पर सीधे tap करके देख सकते हैं। Blind/Chaal, Side Show, Show, Pack और All In options खेल की स्थिति के अनुसार आते हैं।
- ये Gaming Club की अपनी graphics और game code हैं। Official Octro written guide and public tutorial descriptions were consulted. YouTube playback stalled, so exact behavior in those apps was not verified.

## Version notes

Only Classic and Team Up are available for new Ludo games. Each die always has six faces. The third consecutive six skips the move. Team and individual point distribution, commissions and exit payouts are unchanged. Teen Patti retains all six variants. See RULES.md for exact behavior. V5 includes a choice of nine profile portraits, new vector play surfaces, hand and dice animations, a new lobby and entry presets. Profiles without a saved avatar get a default portrait until they choose one. It does not certify parity with another app's rules, timing or visuals.

The included preview has no backend or network gameplay. Its timer is illustrative. The live service uses an actual server deadline. Tested locally with engine and WebSocket checks plus JS rendering with mock DOM inputs. A successful physical-device layout test, staging rollout, voice-network test and live Telegram integration have not been verified. Simple animated SVG, CSS depth and illustrated 3D-style artwork are used. Some labels remain English. Do not use real money.

## ZIP जाँच

TESTS.txt में स्थानीय test results देखें। examples में दोनों games की playing surface की sample images हैं। Live buttons और status के लिए demo.py चलाएँ। Preview.html को फिर से बनाने के लिए project root में `python -c "from build_preview import build; build()"` चलाएँ। Optional image export uses Node with sharp installed and `node render.cjs`. The server has no Node dependency.
