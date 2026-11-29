# QuickReel Studio

Browser mein hi video banaiye. YouTube, Facebook, Instagram, TikTok aur Shorts ke liye. (v3)

- Koi app chahiye nahi. Sirf browser (Chrome, Edge, Firefox, Safari).
- Koi AI nahi. Script ki line se scene apne aap banti hai, aur us line ki lambai se timing tay hoti hai.
- Koi server nahi, koi login nahi. Aapki photo, video aur awaaz aapke browser se bahar nahi jaati.
- Koi library ya CDN nahi. Sirf HTML, CSS aur JavaScript (plain ES5 style).

## Video kaise banayein (3 line)

1. Quick start mein apni script likhiye, har line ek scene. Phir "Naya banayein" dabayein, ya Template gallery se koi template chunkar "Template lagayein" dabayein.
2. Caption style, brand kit (font, rang), overlay (progress bar, watermark, patti) chuniye. Photo ya video, music jodiye.
3. Quality chuniye, "Video banayein" dabayein, ya "Sab sizes banayein" se 9:16, 16:9, 1:1 aur 4:5 ki alag-alag MP4 ek ke baad ek banwaiye.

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
- iPhone Safari mein export adhoora ho sakta hai. Agar video na bane to Chrome ya Android par try karein.
- Caption ka safe area aur safe zone ke numbers andaaze hain, platform ki pakki maap nahi.

## Kya test kiya gaya aur kya nahi

Test kiya (is code ke saath):
- Node unit tests (kul 53): script se scene, timing, timeline, save ka data (12 tests); MP4 ka box structure, sample sizes, key frames, audio track (9 tests); beat pehchan aur export ka fallback (8 tests); v3 ke naye logic (24 tests): caption ka word timing aur highlight, safe area, saare templates script se scenes banate hain, batch ke sizes aur file ke naam, undo aur redo (merge, limit, reset), brand aur caption style ki safai, Ken Burns presets, aur har transition aur caption style ko ek nakli canvas par bina error ke chalana.
- Syntax check: sab js files `node --check` se pass.
- Headless Chromium (bina GPU): index page khulta hai aur naye controls (caption style, template, batch) page mein hain. Smoke page par frames sahi banate hain (pixels dikhte hain).

Test nahi kiya:
- Asli phone (Android, iPhone) par export ka samay, memory aur garmi.
- iOS Safari, Firefox aur Chrome/Edge mein AAC awaaz. Firefox aur desktop Linux par AAC ka bharosa nahi hai.
- Browser mein asli pixel check: caption, lower third, overlay, Ken Burns aur transition ka visual result sirf code se check hua, screen par nahi.
- Template gallery, undo/redo, keyboard shortcuts aur batch export ka poora click-through browser mein nahi chalaya gaya. Unka logic node tests se check hua hai.
- Batch export ki 4 sizes ek saath, lambi video par, aur slow device par.
- Devanagari text ka visual check, aur brand font ki list ka asli devices par dikhna.
- Safe zone aur caption safe area ke numbers: TikTok 220/480, Reels 220/450, Shorts 150/400 px (1920 ki height par) ek search snippet se hain, platform ke creator page se nahi. Inhe pakka mat maniye.
- 3 minute ki lambi video ka export.
- `tests/smoke.html` ka export wala hissa headless Chromium mein poora nahi hua (time khatam ho gaya, koi pakka error nahi mila).

## Chalane ke liye

Kisi bhi static server se kholiye, ya seedha `index.html` browser mein kholiye.

```
node tests/core.test.js
node tests/mp4.test.js
node tests/beat-export.test.js
node tests/v3.test.js
```

Browser test ke liye `tests/smoke.html` kholiye. Woh frames banane ka chhota test chalata hai. Export wala hissa headless browser mein poora nahi chal paya, isliye us par apne browser mein khud ek baar check karein.

## Files

- `index.html` - page ka dhancha
- `css/style.css` - design (mobile pehle, dark aur light)
- `js/core.js` - data, timing, Quick start ke rules, samples, brand aur overlay ki safai
- `js/captions.js` - caption ka word timing, highlight aur safe area (bina DOM)
- `js/templates.js` - template gallery ke scene banane ke rules (bina DOM)
- `js/batch.js` - ek saath kai size ke export ki yojana (bina DOM)
- `js/history.js` - undo aur redo (bina DOM)
- `js/render.js` - canvas par frame banana (preview aur export dono yahi use karte hain)
- `js/export.js` - purana real-time export (MediaRecorder), fallback ke liye
- `js/mp4.js` - apna fragmented MP4 writer (koi library nahi)
- `js/export-fast.js` - frame-by-frame export (WebCodecs H.264 aur AAC)
- `js/beat.js` - music ke beat pehchanna
- `js/app.js` - screen ka control, save aur load, uploads, shortcuts
- `tests/` - unit test aur browser smoke test
