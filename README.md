# QuickReel Studio

Browser mein hi video banaiye. YouTube, Facebook, Instagram, TikTok aur Shorts ke liye. (v4: Style Engine)

- Koi app chahiye nahi. Sirf browser (Chrome, Edge, Firefox, Safari).
- Koi AI nahi. Script ki line se scene apne aap banti hai, aur us line ki lambai se timing tay hoti hai.
- Koi server nahi, koi login nahi. Aapki photo, video aur awaaz aapke browser se bahar nahi jaati.
- Koi library ya CDN nahi. Sirf HTML, CSS aur JavaScript (plain ES5 style).

## Video kaise banayein (3 line)

1. Quick start mein apni script likhiye, har line ek scene. Phir "Naya banayein" dabayein, ya Template gallery se koi template chunkar "Template lagayein" dabayein.
2. Caption style, brand kit (font, rang), overlay (progress bar, watermark, patti) chuniye. Photo ya video, music jodiye.
3. Quality chuniye, "Video banayein" dabayein, ya "Sab sizes banayein" se 9:16, 16:9, 1:1 aur 4:5 ki alag-alag MP4 ek ke baad ek banwaiye.

## Naya v4: Style Engine (ek tap mein poori look)

- 48 styles, 22 groups mein: Cinematic / Hollywood (teal-orange, letterbox, trailer), Documentary, Nature, Islamic (sirf rang aur saada geometric border, koi Quran text ya dharmik daava nahi), Devotional (shant), News, Vlog, Travel, Reel / TikTok, Podcast, Motivation, Corporate, Retro / VHS, Anime-ish, Minimal, Neon, Vintage film, Wedding, Product, Sports hype, Story / Shayari, aur "Sirf harkat (motion)".
- Motion styles: Zoom Out Every Image, Zoom In Every Image, Alternate Zoom, Slow Pan. Har photo ki harkat badalti hai, look wahi rehta hai.
- Har style ka live thumbnail preview. Search (naam, description ya group se), group ka filter.
- Intensity (jor) slider 0 se 100%: harkat, grade aur border sab us hisaab se halke ya tez.
- Mix: ek style se look, doosri style se harkat.
- Meri style: jo abhi video mein hai use naam dekar save karein. Browser mein rehti hai. JSON file mein download aur import bhi hota hai.
- Surprise me: ek rule-based random pick (koi AI nahi). Look aur harkat dono ek saath badalte hain.
- Lagane ka tareeka: "Poore video par" ya "Sirf chuna hua scene". Har lagaana Ctrl+Z se wapas ho sakta hai.

### Style kaise lagayein (3 line)

1. Quick start se scenes banayein, ya kuch photo/scene jodiye. Style panel kholiye.
2. Koi style ka card dabayein (poore video par lagegi). Pehle dekhna ho to "Dekhein" dabayein.
3. Jor ka slider, Mix, ya Surprise me se chhed-chhad kar "Meri style" mein save kar lijiye.

## Naya v3 mein kya hai

- Captions: script ki timing se har shabd ka time, aur teen style: Karaoke (bold, bolte waqt shabd ka rang badalta hai), Dibba (dark box), Saada (bina dibbe ke). Caption neeche ke safe area mein rehte hain.
- Template gallery: 11 templates (samachar, quote, product promo, tutorial steps, countdown, pehle-baad mein, listicle, intro-outro, lower third, kahani, ek-ek fact). Script bhar kar ek tap mein scenes ban jaate hain.
- Batch export: 9:16, 16:9, 1:1 aur 4:5 mein se jo chahein, ek ke baad ek, har size ki alag MP4 download link ke saath. Progress dikhta hai.
- Ken Burns (zoom in, zoom out, pan left, pan right) photo aur photo background par. Naye transitions: neeche se upar, gol parda (iris). Naye text animation: upar uthkar aur upar se girkar.
- Lower third (naam patti), progress bar, watermark text, patla border ya rang ki patti.
- Brand kit: accent aur text ke rang, aur font (system fonts ki list se). Devanagari ke liye automatic font hi chalega.
- Undo aur redo (Ctrl+Z, Ctrl+Shift+Z ya Ctrl+Y). Space se chalao/roko, Ctrl+D se scene copy, Alt+Upar/Neeche se scene ka kram badlein.
- Autosave ab har badlaav ke baad 0.8 second mein hota hai, aur undo ka itihaas usi se alag rehta hai.
- Pichhle v2 ki sab suvidhayein (WebCodecs MP4, purana MediaRecorder fallback, beat pehchan, voice-over, save aur load) waise hi hain.

Kya nahi badla:
- Scene ko drag karke kheechna (drag reorder) abhi nahi hai. Scene ko Upar aur Neeche button se badal sakte hain.
- Brand logo upload abhi nahi hai. Watermark ke liye text daal sakte hain.

## Zaroori baatein

- Export ke dauran screen band na karein aur tab ko khula rakhein. Background tab mein kaam ruk sakta hai.
- Batch mein chaar sizes ek ke baad ek banti hain, isliye lambi video par kaafi wait lag sakta hai.
- Agar browser WebCodecs na de, to har size purane real-time tareeke se banegi, jo video ki lambai jitna samay lega.
- Browser mein save ki hui project mein photo ya video nahi hoti. Dobara kholne par woh file phir se chunni padegi. Isliye project file (JSON) bhi save kar lijiye.
- Meri style browser mein rehti hai. Dusre phone par le jaane ke liye "Meri styles file mein download" dabayein.
- Caption ka safe area aur safe zone ke numbers andaaze hain, platform ki pakki maap nahi.

## Kya test kiya gaya aur kya nahi

Test kiya:
- Node unit tests, kul 73 pass, 0 fail: core 12, mp4 9, beat-export 8, v3 24, styles 20.
- Styles tests mein ye check hota hai: style ke id aur groups, pacing sirf chune scenes par, music ka ducking, mix, save aur import ka round trip, galat JSON par message, surprise, motion presets, aur styles ka frame bina error ke banna.
- Headless Chromium (bina GPU), asli index.html par: 48 style cards aur unke live thumbnails bante hain, console ya page mein koi error nahi. Ye chale: style lagana (Islamic, VHS, Hollywood), Surprise me, Mix, Meri style save, search (zoom, islamic), JSON file import (sahi file se style aayi, galat entry chhodi gayi), aur galat file par sahi message.
- Chromium mein style ke saath export: 1080x1920, H.264, 29.1 second ka MP4 download hua (ffprobe se check). Ek frame dekha: rang aur border sahi.
- Hollywood card par letterbox patti dikhti hai, aur Islamic border par 8-point taare dikhte hain (card ke close-up se dekha).

Test nahi kiya:
- Asli phone (Android, iPhone) par panel ka look, thumbnails, export ka samay, memory aur garmi.
- iOS Safari, Firefox aur Chrome/Edge mein style export.
- Lambi video (kai minute) ka export.
- Selected scene par style lagana, poore click-through se nahi. Logic test mein ye check hua hai, lekin browser mein ek scene chunkar ek baar dekh lijiye.
- Islamic border simple hai: seedhi lines aur 8-point taare. Ye jatil arabesque nahi hai, aur ise dharmik design ka daava nahi maana gaya.
- Search Devanagari shabdon par kaam nahi karta (0 result). Naam aur description Hinglish/English mein hain.
- Reduced motion setting ka asli browser mein check nahi hua, sirf CSS mein rule hai.
- Style export ki file browser mein download nahi ki gayi. Round trip logic test se check hua hai.
- v3 ka poora browser click-through (template gallery, batch chaar sizes, keyboard shortcuts) is round mein nahi hua. Unka logic node tests se check hua hai.
- Caption aur text ka visual result (safe area, lower third, Devanagari font) sirf code se check hua hai, asli devices par nahi.

## Chalane ke liye

Kisi bhi static server se kholiye, ya seedha `index.html` browser mein kholiye.

```
node tests/core.test.js
node tests/mp4.test.js
node tests/beat-export.test.js
node tests/v3.test.js
node tests/styles.test.js
```

Browser test ke liye `tests/smoke.html` kholiye. Woh frames banane ka chhota test chalata hai.

## Files

- `index.html` - page ka dhancha (style panel ke controls bhi)
- `css/style.css` - design (mobile pehle, reduced motion ka rule)
- `js/styles.js` - v4 style engine: 48 styles, search, mix, apply, save, import, export, surprise (bina DOM, bina network)
- `js/core.js` - data, timing, Quick start ke rules, samples, brand aur overlay ki safai
- `js/captions.js` - caption ka word timing, highlight aur safe area (bina DOM)
- `js/templates.js` - template gallery ke scene banane ke rules (bina DOM)
- `js/batch.js` - ek saath kai size ke export ki yojana (bina DOM)
- `js/history.js` - undo aur redo (bina DOM)
- `js/render.js` - canvas par frame banana: motion, grade, grain, letterbox, border (preview aur export dono yahi use karte hain)
- `js/export.js` - purana real-time export (MediaRecorder), fallback ke liye
- `js/mp4.js` - apna fragmented MP4 writer (koi library nahi)
- `js/export-fast.js` - frame-by-frame export (WebCodecs H.264 aur AAC)
- `js/beat.js` - music ke beat pehchanna
- `js/app.js` - screen ka control, style panel, save aur load, uploads, shortcuts
- `tests/` - unit test aur browser smoke test
