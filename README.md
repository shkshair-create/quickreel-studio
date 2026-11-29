# QuickReel Studio

Browser mein hi video banaiye. YouTube, Facebook, Instagram aur TikTok ke liye. (v2)

- Koi app chahiye nahi. Sirf browser (Chrome, Edge, Firefox, Safari).
- Koi AI nahi. Script ki line se scene apne aap banti hai, aur us line ki lambai se timing tay hoti hai.
- Koi server nahi, koi login nahi. Aapki photo, video aur awaaz aapke browser se bahar nahi jaati.
- Koi library ya CDN nahi. Sirf HTML, CSS aur JavaScript.

## Video kaise banayein (3 line)

1. Quick start mein apni script likhiye, har line ek scene. Phir "Naya banayein" dabayein.
2. Platform aur rang theme chuniye. Photo ya video, music jodiye. Music ho to "Music ke beat par scenes baantein" se scene ka time beat ke hisaab se set ho jaata hai.
3. Quality chuniye, "Video banayein" dabayein, aur download button se MP4 utaar lijiye.

## Naya v2 mein kya hai

- MP4 export ab frame-by-frame banta hai (30 fps, H.264, 1080 pixel tak). Asli samay se tez chalta hai. Browser mein support na ho to purana real-time tareeka (MediaRecorder) apne aap chalta hai.
- Quality do tarah ki: "Achhi quality" (8 Mbps) aur "Chhoti file" (5 Mbps).
- Awaaz (music aur voice-over) ek saath mix hokar AAC mein jaati hai, jahan browser ye codec de. Jahan nahi deta, video bina awaaz ke banti hai aur app batata hai.
- Music ke beat pehchan kar scene ke time set karna (rough hai, haath se badal sakte hain).
- Preview mein safe zone ki guide (sirf dekhne ke liye, video mein nahi jaati). Iske number abhi check nahi hue hain.
- Own MP4 writer aur beat pehchan ke liye node tests (`tests/mp4.test.js`, `tests/beat-export.test.js`).

## Features

- Platform presets: YouTube 16:9, Shorts/Reels/TikTok 9:16, Instagram 4:5 aur 1:1, Facebook 16:9.
- Scene timeline: layout (big, title-sub, quote, list, counter, photo, end), kitne second, text animation (fade, slide, pop, typewriter, word), transition aur background (rang, gradient, photo ya video).
- Photo, video, music (volume ke saath) aur mic se voice-over.
- Sample projects aur brand rang (dark aur light themes).
- Captions (neeche ka text) on ya off.
- Project save: file mein (JSON, photos ke saath) ya browser mein (localStorage).
- Devanagari text system fonts se dikhna chahiye.

## Zaroori baatein

- Export ke dauran screen band na karein aur tab ko khula rakhein. Background tab mein kaam ruk sakta hai.
- Lambi video (kai minute) mein wait lamba ho sakta hai, aur phone par dhire chalega.
- Browser mein save ki hui project mein photo ya video nahi hoti. Dobara kholne par woh file phir se chunni padegi. Isliye project file (JSON) bhi save kar lijiye.
- iPhone Safari mein export adhoora ho sakta hai. Agar video na bane to Chrome ya Android par try karein.

## Kya test kiya gaya aur kya nahi

Test kiya (is code ke saath):
- Node unit tests: script se scene, timing, timeline, save ka data (12 tests); MP4 ka box structure, sample sizes aur offsets, key frames, audio track (9 tests); beat pehchan aur export ka fallback (8 tests).
- Headless Chromium (bina GPU): index page bina script error ke khulta hai; sample project ka MP4 bana (H.264 High, 1080x1920, 30 fps, 25.5 second) aur poora decode hua; UI ke "Video banayein" button se chhoti quality ki MP4 download link bani; 120 BPM ki click track par beat lagbhag 119 BPM mile aur scene ke time set hue.
- ffprobe se bana hua test MP4 video aur AAC audio (48 kHz, stereo) dono ke saath padha gaya.

Test nahi kiya:
- Asli phone (Android, iPhone) par export ka samay aur memory.
- iOS Safari, Firefox aur Chrome/Edge mein AAC awaaz (headless Linux Chromium mein AAC encoder nahi tha, isliye us test mein awaaz nahi aayi).
- Devanagari text ka visual check.
- Safe zone ke numbers: TikTok 220/480, Reels 220/450, Shorts 150/400 px (1920 ki height par) ek search snippet se hain, platform ke creator page se nahi. Pakka karne se pehle inhe mat maniye.
- 3 minute ki lambi video ka export.
- Ek saath teeno size (9:16, 1:1, 16:9) ka batch export: abhi nahi bana.
- Caption ka timing se automatic banna aur templates: abhi nahi bane.

## Chalane ke liye

Kisi bhi static server se kholiye, ya seedha `index.html` browser mein kholiye.

```
node tests/core.test.js
node tests/mp4.test.js
node tests/beat-export.test.js
```

Browser test ke liye `tests/smoke.html` kholiye. Woh render aur export ka chhota test chalata hai.

## Files

- `index.html` - page ka dhancha
- `css/style.css` - design (mobile pehle, dark aur light)
- `js/core.js` - data, timing, Quick start ke rules, samples
- `js/render.js` - canvas par frame banana (preview aur export dono yahi use karte hain)
- `js/export.js` - purana real-time export (MediaRecorder), fallback ke liye
- `js/mp4.js` - apna fragmented MP4 writer (koi library nahi)
- `js/export-fast.js` - frame-by-frame export (WebCodecs H.264 aur AAC)
- `js/beat.js` - music ke beat pehchanna
- `js/app.js` - screen ka control, save aur load, uploads
- `tests/` - unit test aur browser smoke test
