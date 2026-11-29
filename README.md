# QuickReel Studio

Browser mein hi video banaiye. YouTube, Facebook, Instagram aur TikTok ke liye.

- Koi app chahiye nahi. Sirf browser (Chrome, Edge, Firefox, Safari).
- Koi AI nahi. Script ki line se scene apne aap banti hai, aur us line ki lambai se timing tay hoti hai.
- Koi server nahi, koi login nahi. Aapki photo, video aur awaaz aapke browser se bahar nahi jaati.
- Koi library ya CDN nahi. Sirf HTML, CSS aur JavaScript.

## Video kaise banayein (3 line)

1. Quick start mein apni script likhiye, har line ek scene. Phir "Naya banayein" dabayein.
2. Platform (YouTube, Shorts/Reels, Instagram, Facebook) aur rang theme chuniye. Chahein to photo ya video, music aur voice-over jodiye.
3. "Video banayein" dabayein, aur download button se file utaar lijiye.

## Features

- Platform presets: YouTube 16:9, Shorts/Reels/TikTok 9:16, Instagram 4:5 aur 1:1, Facebook 16:9.
- Scene timeline: layout (big, title-sub, quote, list, counter, photo, end), kitne second, text animation (fade, slide, pop, typewriter, word), transition aur background (rang, gradient, photo ya video).
- Photo, video, music (volume ke saath) aur mic se voice-over (MediaRecorder).
- Sample projects aur brand rang (dark aur light themes).
- Video export browser mein: MP4 jahan support ho, warna WebM. Progress bar aur "Ruk jaayein" button.
- Captions (neeche ka text) on ya off.
- Project save: file mein (JSON, photos ke saath) ya browser mein (localStorage).
- Devanagari text system fonts se dikhna chahiye. Abhi asli browser par ye visual check nahi hua.

## Zaroori baatein

- Video asli samay (real time) mein banti hai. 1 minute ki video ko lagbhag 1 minute lagega.
- Export ke dauran screen band na karein aur tab ko khula rakhein. Background tab mein recording ruk sakti hai.
- Browser mein save ki hui project mein photo ya video nahi hoti. Dobara kholne par woh file phir se chunni padegi. Isliye project file (JSON) bhi save kar lijiye.
- Video ki awaaz ka mix Chrome aur Firefox mein sabse achha chalta hai. Kuch browsers mein awaaz nahi mix hoti; tab app batayega.
- iPhone Safari mein MediaRecorder adhoora ho sakta hai. Agar video na bane to Chrome ya Android par try karein.

## Kya test kiya gaya aur kya nahi

- Test kiya: core logic (script se scene, timing, timeline, save aur load ka data) node unit tests se. Headless Chromium mein scenes canvas par render hote hain, aur export ka code chalta hai aur ek MP4 blob banata hai.
- Test nahi kiya: asli phone browser par export, Devanagari fonts ka visual check (system font par depend karta hai), video backgrounds ka export mein sync, aur lambi videos.

## Chalane ke liye

Kisi bhi static server se kholiye, ya seedha `index.html` browser mein kholiye.

```
node tests/core.test.js
```

Browser test ke liye `tests/smoke.html` kholiye. Woh render aur export ka chhota test chalata hai.

## Files

- `index.html` - page ka dhancha
- `css/style.css` - design (mobile pehle, dark aur light)
- `js/core.js` - data, timing, Quick start ke rules, samples
- `js/render.js` - canvas par frame banana (preview aur export dono yahi use karte hain)
- `js/export.js` - video banana (captureStream, WebAudio, MediaRecorder)
- `js/app.js` - screen ka control, save aur load, uploads
- `tests/` - unit test aur browser smoke test
