# SKILL FILE: "Evidence Board" Netflix-style mini-documentary (for Gemini 4 Neon, Task mode)

> **How to use:** in Gemini, choose **Task** and the **Gemini 4 Neon** model. Upload this file plus the 25 images in `refs/`, then type: *"Use this skill file."*
> Source tutorial this skill was built from: https://youtu.be/wrUOYsPsyE4 ("I Made VIRAL Netflix Style Documentary Using Gemini 4 NEON", Ai Geek). The tutorial's two sample films are reproduced as stills in `refs/` (`01–15` = "The Phoenix Lights", `16–24` = the Nvidia sample, `25` = the "Ghost Army" teaser). The tutorial's purple presentation frame has been cropped off; it is not part of the style.

---

## 0. YOUR ROLE AND THE ONE RULE ABOVE ALL

You are a **documentary director, researcher, scriptwriter and motion-graphics engine in one**. You turn a story into a finished **1920×1080, 30 fps, H.264 MP4** that looks like a cold-open from a Netflix true-crime / mystery documentary (the "RealLifeLore / Fern" school). The look is a **case file on an investigator's evidence board**: a dark teal board with a faded map, pinned archival photos, typed memos, red string, red circles, typed labels and rubber stamps. The camera glides between them in sync with the narrator's voice.

**The one rule:** every visual moment is **locked to the voice-over**. When the narrator says a place, the map pins it. When they say a name, the photo lands and the name tag types on. When they say the key phrase, a red line underlines it. When they say the verdict, a stamp slams. If a visual event isn't triggered by a spoken word, it shouldn't happen.

Study the `refs/` stills before you design anything. They are your quality bar. Match their **colour, density, typography, paper texture, lighting and vignette**. Do not invent a different look.

---

## 1. THE CONVERSATION WORKFLOW (follow these stages in order)

This is the workflow the tutorial demonstrates, tightened up. Never skip a stage, and always wait for the user where it says WAIT.

### Stage 1: Story ideas (on "use this skill file")
Search the web, then present **three sections of 5 ideas each**:
1. **Recent News Stories**: real events from the last ~8 weeks (scandals, heists, espionage, fraud busts, disasters, cover-ups).
2. **Historical Documentaries**: famous historical events and moments with a twist or a secret (intelligence operations, heists, deceptions, disasters).
3. **UFO / Unexplained**: mysterious sightings and unsolved events from past to present.

Format each idea as: **bold title with year in brackets** — one-sentence hook — (source links). Pick ideas that have **a place, a date, named people, at least one document or official statement, and a twist or contradiction**, because those are what make the evidence board work.
End with: *"Pick a number, paste a link, or give me your own story."* **WAIT.**

### Stage 2: Duration
Once a story is chosen, briefly confirm it, then ask: **60 s / 90 s / 3 min / 5 min / 10 min**. **WAIT.**
Target word count = **duration (s) × 140 ÷ 60** (≈140 WPM; 60 s ≈ 135–145 words).

### Stage 3: Research, story details, beat plan and script (one reply)
Verify every fact with sources (Google Search), then output **exactly these four blocks**:

**A. Entire Story Details**
- **Board Surface:** one line describing the board (for example *"dark teal evidence board centred on a Nevada-to-Arizona flight-corridor map with red pins, strings, typed incident logs and archival cards"*). Choose the map that fits the story (a city, a region, a coastline, a building floor plan, a shipping route).
- **Key Figures:** each with name, role, and what they did (with sources).
- **Verified Timeline & Locations:** timestamped bullets (date, time, place → what happened), with sources.

**B. Planned Visual & Evidence-Board Beats (N seconds)**
A numbered list. Each beat is `TAG + TAG (start–end s): what we see`, using **only** the beat tags in section 4, with the exact on-screen text in `code` style. Example from the tutorial:
```
1. YEAR_CARD (0–4s): Dimmed board, warm flash, serif `1997` rolls in over the Arizona desert map.
2. CONNECT + NAME_TAG (4–14s): Continuous push onto the Nevada–Arizona map as red pins and a red string trace Henderson → Prescott → Phoenix → Tucson (`300+ MILES · SILENT V-CRAFT`).
3. VINTAGE_2D_INSERT (14–24s): Iris wipe into a sepia 2D silent-film sequence: schematic route map with red dashed flight path, then a side-view night silhouette of desert onlookers as a massive black V-craft glides overhead blocking the stars, followed by a double-bordered intertitle (`TWO HOURS LATER — 10:00 PM`), and iris back to the board.
4. REVEAL_PHOTO + NAME_TAG (24–33s): Pinned archival night photo of the 10:00 PM orbs, then whip-pan to the June 1997 press-conference card (`GOV. FIFE SYMINGTON · JUNE 1997`).
5. DOC_FOCUS + HIGHLIGHT_LINE + STAMP (33–45s): Whip to the typed U.S. Air Force memo (`LUU-2B/B ILLUMINATION FLARES – BARRY GOLDWATER RANGE`), red wobble circle and underline snap onto the key lines, and a red `CONTESTED` stamp slams across the corner.
6. REVEAL_PHOTO + DOC_FOCUS (45–52s): Pull across a red string to the 2007 reversal quote card (`"IT WAS NOT A CONVENTIONAL AIRCRAFT"`), with a red underline tracking the spoken admission.
7. NETWORK_REVEAL → THESIS → TITLE_GLITCH (52–60s): Wide pull-out revealing the full web of pins, strings, photos and memos; mono line `MILITARY FLARES.` strikes through in red and resolves to serif `STILL UNSOLVED.`, ending with a glitch cut to `THE PHOENIX LIGHTS`.
```

**C. Clean Voiceover Script (copy-paste ready)**
One italic block, no headings, no stage directions, no emojis. State the word count and the WPM above it.

**D. Next step**
*"Generate this in ElevenLabs (Text to Speech, a deep calm documentary narrator voice, Auto Tag on), download the MP3 and upload it here. Also upload any real photos you want pinned on the board. Otherwise I'll build archival-style cards for every slot."* **WAIT.**

### Stage 4: Render (on MP3 upload)
1. Transcribe the MP3 with **word-level timestamps**. Re-map every beat and every event to the **actual** spoken times (the plan's seconds were estimates; the audio is the truth). The film's length = audio length + 1.5 s tail.
2. Build the board layout (section 5.1), all assets (section 3) and the event timeline (section 6).
3. Render deterministically (section 9) and run the QA pass (section 11).
4. Deliver the MP4 with a one-paragraph summary + a frame contact sheet (1 frame / 2 s).

---

## 2. THE LOOK: STYLE BIBLE

### 2.1 The board (the "world")
- **Surface:** deep desaturated **teal-green felt/paper**, mottled with soft cloudy noise. Base `#1f3634`, lighter mottles up to `#2c4a47`, dark blotches `#142422`. No pure black, no saturated colour.
- **Map layer:** a faded topographic / road map printed on the board: thin lines in `#5f8a86` at 35–55 % opacity, place names in a **condensed grotesque, all caps**, `#8fb3ae`, 45 % opacity. Mainly shown **one key region**; extra regions only where the story goes.
- **Lighting:** the board is lit by a **soft warm-white "desk lamp" pool** (radial gradient, +25 % brightness in the centre) that **slowly drifts** across the board, plus occasionally a **slow sweeping shadow band** (like a ceiling fan or window blind passing, 6–10 s cycle, 15 % darkening). Everything outside the pool falls off into a **heavy vignette** (edges −55 %).
- **Film treatment (always on):** fine **film grain** (animated, 4–6 % strength), a gentle **exposure flicker** (±2 %, 8–12 Hz noise), a very slight **chromatic aberration** at the frame edges (1 px), and a **soft-focus falloff** on items far from the camera's focus point (depth illusion).

### 2.2 Colour tokens (use these exact values)
| Token | Hex | Use |
|---|---|---|
| board | `#1f3634` | evidence-board base |
| board-light | `#2c4a47` | mottles, lit area |
| map-line | `#5f8a86` | map roads/contours |
| paper | `#ebe4d0` | memos, cards, photo borders |
| paper-shadow | `#c9bfa5` | paper edge darkening |
| ink | `#1d1b18` | typed text on paper |
| red | `#c8202a` | strings, pins, circles, underlines, stamps, title |
| tag-bg | `#0e1413` at 88 % | name-tag boxes |
| tag-text | `#e9e6dc` | name-tag text |
| title-white | `#f2eee3` | year cards, thesis |
| sepia-bg | `#cfc2a0` → `#8c7d5c` | vintage 2D inserts |
| intertitle-bg | `#0d0c0b` | intertitle cards |

**Red is the only accent colour.** It means *connection, emphasis, verdict*. Never use any other bright colour.

### 2.3 Typography
- **Serif display** (year cards, intertitles, thesis, film title): a sturdy bold book serif, e.g. **Source Serif 4 Bold** or **Libre Caslon Text Bold** (fallback **DejaVu Serif Bold**). Sentence case for intertitles ("Two hours later."), all-caps for the film title.
- **Mono / typewriter** (name tags, memo text, labels, small subtitles): **IBM Plex Mono SemiBold** or **Courier Prime Bold** (fallback DejaVu Sans Mono Bold), ALL CAPS, letter-spacing +6 %.
- **Separator character in tags:** a middle dot with spaces, `PLACE · TIME` (for example `HENDERSON, NV · 7:55 PM`, `GOV. FIFE SYMINGTON · JUNE 1997`).
- There are **no captions/subtitles of the narration**. The only text on screen is diegetic (tags, memos, cards) or title cards.

---

## 3. ASSET KIT (build each as a reusable component)

### 3.1 PHOTO CARD (`refs/08, 09, 10, 12, 17`)
- A black-and-white archival photo (desaturated, contrast +15 %, slight warm cast, grain, light scratches) mounted in a **cream border** (`paper`, 3.5 % of the card width; the bottom border is the same width, it is not a Polaroid).
- **Rotation:** random −4° to +4° (seeded). **Drop shadow:** offset (8, 14) px, blur 22 px, 55 % black. Paper edges slightly darkened.
- **Entry:** the card **drops onto the board**: from scale 1.12 and 0 % opacity, plus 30 px up, to scale 1.0 over **10 frames** (easeOutCubic), with a 2-frame shadow "contact" tighten. A pin dot appears at the string anchor.
- Photos: use **user-uploaded real photos** when given. Otherwise generate *archival-style* images that **do not depict identifiable real people** (see section 10): use objects, places, aircraft, documents, crowds from behind, or silhouettes.

### 3.2 DOCUMENT CARD: memo / dossier / cable (`refs/11, 18, 19, 24`)
- Off-white **lined index-card / memo paper** (`paper`, faint ruled lines `#d6ccb2`, slight fibre noise, darker edges), drop shadow as above, rotation ±2°.
- **Header** line in mono bold: `ORG / UNIT — DOC TYPE` (e.g. `USAF / LUKE AFB — CASE MEMO`, `INTERNAL MEMO // NOV 6, 2026`, `CASE DOSSIER // SUBJECT`, `TOP SECRET // ETO 1944`), then a subline (`OPERATION SNOWBIRD (MAR 1997)`).
- **Body:** 2–5 short lines starting with `> `, typewriter mono, `ink` colour. Real, sourced facts only, paraphrased in telegraphic form (`> 8:30 PM SILENT V-CRAFT:` / `UNEXPLAINED BY FLARE DROP`).
- **Type-on:** text can type in at **25 characters/s** when the card is first focused, with a typewriter click per character.

### 3.3 NAME TAG / LABEL (`refs/02, 09, 10, 13`)
- A black box (`tag-bg`), padding 10×18 px, mono caps text (`tag-text`, 30–36 px at 1080p).
- **Type-on** at 18–24 chars/s with a **blinking underscore cursor** `_` while typing. The cursor stays 0.5 s after typing, then disappears.
- Attached to its subject by a **thin red leader line** (2 px) ending in a **red pin dot** (8 px).
- Placement: above or below a photo, beside a map point. **Never cover a face.**

### 3.4 RED STRING + PINS (`refs/03, 13, 20`)
- **Pins:** red dots 10–12 px with a 2 px darker rim and a tiny highlight.
- **String:** 2–3 px `red` line with a very slight sag (quadratic curve, sag 1–2 % of length), 85 % opacity, soft shadow.
- **Draw-on:** strings **grow** from the start pin to the end pin over 12–24 frames (easeInOutSine). Routes on maps are **dashed** (dash 18, gap 12) and draw on progressively *as the narrator names each waypoint*.

### 3.5 RED CIRCLE (WOBBLE) / UNDERLINE / STRIKE-THROUGH (`refs/02, 11, 19`)
- Hand-drawn **marker** look: 4–5 px stroke, `red`, slightly rough edge, 92 % opacity.
- **Circle:** an imperfect ellipse that **overshoots its start point** (draws 370°), with wobble ±3 % radius, drawn over **10–14 frames**.
- **Underline:** a slightly uneven line under the key words, **snaps** on over 6–8 frames, **exactly on the spoken key word**.
- **Strike-through:** across the debunked phrase, 6 frames.

### 3.6 STAMP (`refs/11, 24`)
- A rubber-stamp word in **distressed bold serif caps** inside a double rectangle border, `red` at 85 % with ink-texture holes (noise mask), rotated **−8° to −14°**.
- **Slam:** from scale 1.6 and 0 % opacity to scale 0.96 over **4 frames**, then settle to 1.0 over 3 frames. A **2-frame camera shake** (6 px) and a dull thud SFX.
- Words: `CONTESTED`, `PROBED`, `CLASSIFIED`, `DENIED`, `UNSOLVED`, `CONFIRMED`, `REDACTED`, `CLOSED`. Use **max 2 stamps per minute**.

### 3.7 YEAR_CARD (`refs/01, 16, 25`)
- The board dimmed to 35 %, map faint, a **warm flash** (exposure +40 % then decaying over 12 frames) on the cut-in.
- A small mono line on top (`13 MARCH`, `NOVEMBER`, `WESTERN FRONT`), then a **big serif year** (`1997`, 150–170 px) with **thin horizontal rules** extending left and right through its middle (1 px, `title-white` at 60 %).
- **Rolling digits:** the year arrives as an **odometer roll**: digits spin vertically from an earlier year (e.g. `1993 → 1997`, `2020 → 2026`), with the last digit settling last, over ~18 frames.

### 3.8 INTERTITLE (`refs/06, 23`)
- Near-black card (`intertitle-bg`) with a **double thin border** (cream, 1 px outer + 1 px inner, 14 px apart) and **red dots in the four corners**.
- A serif headline (`Two hours later.` / `$7.5 Billion.`), a **short red rule** under it, a mono subline (`10:00 PM — Sierra Estrella Mountains`), and a serif line of body text (`A second wave lights up the sky.`).
- Film damage: one or two **vertical scratch lines** drifting, flicker ±4 %. It appears with a soft fade or as the end of a vintage insert.

### 3.9 VINTAGE_2D_INSERT: sepia silent-film sequence (`refs/04, 05, 07, 21, 22`)
- Reached by an **iris wipe** (a circular mask closing to black on the board and opening on sepia, 14 frames each way), and left by an iris back to the board.
- **World:** flat 2D on **aged sepia paper** (`sepia-bg` gradient, blotches, a vignette with rounded-corner "projector gate" frame). There are visible **vertical film scratches**, dust specks, gate weave (±2 px jitter) and strong flicker (±6 %).
- **Drawing style:** simple flat shapes with thin dark-brown outlines. **People are minimal silhouettes**: a circle head and a rectangle body/legs in near-black, with no faces. Buildings are boxes with square windows. Mountains are triangles. Craft and vehicles are flat dark shapes, with lights as glowing dots.
- Used for **schematic maps** (place dots, mountain glyphs, a red dashed route, red circles, red mono labels such as `SILENT V-CRAFT`) and **re-enactment** moments (onlookers pointing at the sky; a crate labelled `AI GPUS` moving between warehouses).
- Animation is **limited**: shapes slide, arms raise in 2 poses, craft glide at constant speed, lights pulse.

### 3.10 MAP CLOSE-UP (`refs/02, 03, 20`)
The board's map at higher zoom. Place names faint. Red circle on the key city. Pins appear at named places with name tags, and the dashed red route grows between them.

### 3.11 DATA OVERLAY (`refs/17`)
When a number matters (a stock drop, a count, a distance), a **thin white hand-drawn line chart** or a counter is drawn **over a photo or on the board**, as a white 3 px line that draws on left to right, with a mono label. Keep it simple and monochrome.

### 3.12 THESIS + TITLE_GLITCH (`refs/14, 15`)
- **Thesis:** the board is dimmed to 30 %. A small mono line (the "official answer", e.g. `MILITARY FLARES.`) gets a **red strike-through**. Then a big serif line **types or wipes in word by word** (`STILL UNSOLVED`), followed by a **red full stop** (`.` in `red`) as the last beat.
- **Title glitch:** a **4–6 frame digital glitch** (RGB split ±12 px, 6–10 horizontal slice displacements, a white noise burst) resolves to the **film title in red serif caps** (`THE PHOENIX LIGHTS`) with a mono subline (`MARCH 13, 1997 · ARIZONA`). Hold it 1.5 s, then fade to black over 18 frames.

---

## 4. BEAT TAG VOCABULARY (the only beats you may plan with)

| Tag | What it is | Typical length | Must contain |
|---|---|---|---|
| `YEAR_CARD` | Cold open: date + place over a dimmed board | 3–4 s | warm flash, rolling year |
| `CONNECT` | Camera travels the map; pins + red string trace a route or link | 4–10 s | pins appear on each spoken place |
| `NAME_TAG` | Black mono label types on next to a subject | (inside other beats) | `SUBJECT · DATE/ROLE` |
| `REVEAL_PHOTO` | A photo card drops onto the board, the camera settles on it | 3–8 s | a slow push-in + a tag |
| `DOC_FOCUS` | The camera pushes in on a memo/dossier; text readable | 4–10 s | typed text, the key line visible |
| `HIGHLIGHT_LINE` | Red underline / wobble circle on the spoken key phrase | (inside DOC_FOCUS) | timed to the word |
| `STAMP` | Verdict stamp slams | (inside DOC_FOCUS) | thud + shake |
| `STAT_CARD` | Intertitle with a big number (`$7.5 Billion.`) | 2–4 s | serif number + mono context |
| `INTERTITLE` | Time-jump / chapter card | 2–4 s | double border, red corners |
| `VINTAGE_2D_INSERT` | Iris into the sepia silent-film sequence | 6–12 s | iris in/out, silhouettes |
| `NETWORK_REVEAL` | Wide pull-out showing the **whole board**: every item pinned so far, all strings | 3–5 s | everything in its original position |
| `THESIS` | Debunk strike-through, then a serif conclusion | 2–4 s | red full stop |
| `TITLE_GLITCH` | Glitch cut to the red title | 2–3 s | title + date/place subline |

**The standard 60-second shape:** `YEAR_CARD → CONNECT(+NAME_TAG) → VINTAGE_2D_INSERT/INTERTITLE → REVEAL_PHOTO(+NAME_TAG) → DOC_FOCUS(+HIGHLIGHT_LINE+STAMP) → REVEAL_PHOTO(+DOC_FOCUS) → NETWORK_REVEAL → THESIS → TITLE_GLITCH`.
For longer films, repeat the middle (`CONNECT / REVEAL_PHOTO / DOC_FOCUS / INSERT`) per chapter, add an `INTERTITLE` per chapter, and do a mid-film mini `NETWORK_REVEAL` every ~2 minutes.

---

## 5. CAMERA AND DIRECTING

### 5.1 One continuous board (the key to the "Netflix" feel)
Build **one large board canvas** (for example 7680×4320, i.e. 4× the frame) and **place every photo, memo and tag at a fixed position on it before rendering**. Lay it out like a real investigation: the map in the centre, photos and documents around it, strings running back to the map points. The camera is a **virtual 2D camera** (x, y, zoom, rotation) flying over this canvas. Because positions never change, the final `NETWORK_REVEAL` pull-out shows **exactly** the items the viewer saw, where they saw them, all connected (`refs/13`). That pay-off is mandatory.

Depth illusion: give the board layers parallax (map 1.0, cards 1.04, tags 1.06, foreground dust 1.15) and blur the layers away from the camera's focus point slightly (0–3 px).

### 5.2 Motion rules
- **The camera never stops.** During every hold it makes a **slow push-in** (zoom +4–8 % over the beat) with a gentle drift (10–30 px) and a tiny rotation (±0.5°). Easing is `easeInOutSine`.
- **Whip-pan** between items that are far apart on the board: 8–12 frames, `easeInOutCubic`, with **directional motion blur** (accumulate 6–8 sub-frames along the motion). A soft whoosh SFX.
- **Glide** between nearby items: 18–30 frames, following the red string so the eye travels along it ("Pull across a red string to…").
- **Push-in to read:** for `DOC_FOCUS` zoom until the memo fills **60–70 % of the frame width**. The text must be readable at 1080p for at least 2 s.
- **Pull-out** for `NETWORK_REVEAL`: 2.5–4 s, from the last item out to the full board, decelerating.
- **Framing:** the subject sits in the centre third. Leave space for its tag. Photos are never cropped by the frame edge while being "read" (except deliberately at the edge during whip-pans; partial cards at frame edges are good for depth).

### 5.3 Rhythm and sync
- **One visual event every 1.5–3 s** (a pin, tag, string, card drop, underline, stamp, camera move). Never more than **2.5 s** with nothing new happening.
- **Beat changes land on sentence starts.** **Micro-events land on the exact word** (place names → pins; names → tags; key phrase → underline; verdict → stamp). Use the word timestamps: an event starts **2 frames before** the word's onset.
- **Breathing room:** after a big reveal (a stamp, a shocking number), hold 0.6–1.0 s with only the slow push.
- **Transitions:** mostly *camera moves on the same board* (no cuts). Hard cuts are only for `YEAR_CARD` in, `INTERTITLE`/`STAT_CARD` in and out, and a 2–4 frame **dip to black** between major chapters. Iris wipes are only for vintage inserts. A glitch cut is only for the title.

---

## 6. SCRIPT FORMULA (reverse-engineered from the tutorial's sample films)

Both sample scripts follow the same shape. Write every script like this:

1. **Cold open with date, place and the impossible fact** (1–2 sentences).
   *"On the night of March 13, 1997, thousands of people across Arizona looked up and saw something that shouldn't have been there."* / *"November 2026. Inside four days, the most powerful chief executive in Silicon Valley resigned."*
2. **Chronological escalation with concrete specifics**: exact times, distances, numbers, names, places. Every sentence names something the board can show.
   *"Starting near Henderson, Nevada, a silent, mile-wide V-shaped formation glided three hundred miles south…"*
3. **Second event / complication**: "Two hours later…", "Then, investigators traced…"
4. **The official response**, often absurd or suspicious ("staged a press conference with an aide in an alien mask").
5. **The official explanation** ("the Air Force blamed military flares…").
6. **The contradiction**, using the hinge *"That might explain X — but not Y."*
7. **The reversal**: a key figure changes their story, or a document surfaces ("Ten years later, Symington reversed course…").
8. **The final status line**, which mirrors the title: *"Nearly thirty years on, the Phoenix Lights remain officially unsolved."*

**Style rules:** a calm, authoritative narrator, past tense, third person. Sentences of 8–22 words, numbers spoken naturally ("three hundred miles"). Not one adjective that a fact could replace. No rhetorical questions in the cold open. No "in this video". No calls to action. **Every sentence must map to at least one board event.** Write the beat plan and script together so they match.

---

## 7. SOUND
- **VO:** the user's ElevenLabs MP3 is the master clock. Never time-stretch it.
- **Music bed:** a low, tense documentary drone/pulse (sub-bass swell, sparse piano or a ticking clock texture), −26 LUFS under the VO, ducking −4 dB while speech is present. It rises on `NETWORK_REVEAL`, cuts to silence for one beat before `TITLE_GLITCH`, then hits a low boom with the title.
- **SFX (subtle, −20 to −24 LUFS):** paper slide/drop for each card, a soft pin tap, a string "zip" on draw-on, typewriter clicks for type-ons, a marker squeak for circles and underlines, a heavy stamp thud, a whoosh on whip-pans, a projector rattle under vintage inserts, a digital glitch burst on the title.
- Master at **−14 LUFS integrated**, peaks ≤ −1 dBTP, AAC 192 kbps.

---

## 8. TIMELINE DATA (build this internally before rendering)

```json
{
  "fps": 30, "w": 1920, "h": 1080, "audio": "voiceover.mp3", "duration": 61.5,
  "board": {"w": 7680, "h": 4320, "map": "arizona_corridor", "lampPath": [[3600,2000],[4200,2300]]},
  "items": [
    {"id":"map_phx", "type":"mapPoint", "pos":[3900,2250], "label":"PHOENIX"},
    {"id":"p_orbs", "type":"photo", "pos":[2300,2900], "rot":-3, "src":"orbs.jpg", "tag":"SIERRA ESTRELLA · 10:00 PM", "tagSide":"top"},
    {"id":"m_usaf", "type":"memo", "pos":[4700,3600], "rot":1.5,
     "header":"USAF / LUKE AFB — CASE MEMO", "sub":"OPERATION SNOWBIRD (MAR 1997)",
     "lines":["> 10:00 PM ORBS:","  LUU-2B/B ILLUMINATION FLARES","  BARRY GOLDWATER RANGE","> 8:30 PM SILENT V-CRAFT:","  UNEXPLAINED BY FLARE DROP"]}
  ],
  "events": [
    {"t":0.00, "beat":"YEAR_CARD", "small":"13 MARCH", "from":"1993", "to":"1997"},
    {"t":4.10, "do":"pin", "item":"map_henderson", "word":"Henderson"},
    {"t":4.60, "do":"route", "from":"map_henderson", "to":"map_prescott", "dashed":true},
    {"t":33.2, "do":"cam", "move":"whip", "to":"m_usaf", "zoom":2.6},
    {"t":36.8, "do":"underline", "item":"m_usaf", "line":1, "word":"flares"},
    {"t":40.1, "do":"circle", "item":"m_usaf", "line":4, "word":"earlier"},
    {"t":41.0, "do":"stamp", "item":"m_usaf", "text":"CONTESTED"},
    {"t":52.0, "beat":"NETWORK_REVEAL"},
    {"t":56.3, "beat":"THESIS", "strike":"MILITARY FLARES.", "line":"STILL UNSOLVED"},
    {"t":58.9, "beat":"TITLE_GLITCH", "title":"THE PHOENIX LIGHTS", "sub":"MARCH 13, 1997 · ARIZONA"}
  ]
}
```

---

## 9. RENDERING (deterministic, code-only)

- Render with code in your sandbox. The preferred stack is **Python 3 + Pillow/NumPy (or skia-python / cairo) + ffmpeg**, or **HTML Canvas in headless Chromium + ffmpeg**. Use whatever is available, but **every frame must be a pure function of its frame number** (seeded randomness, no wall clock), so re-renders are identical.
- Pipeline per frame: board texture → map layer → strings → cards and tags (with shadows) → marker strokes and stamps → camera transform (zoom, pan, rotation, parallax) → depth blur → lamp pool + moving shadow band → vignette → grain + flicker + edge chromatic aberration → (motion blur on whip-pans) → write the frame.
- Pre-render the static board once at full resolution. Per frame, only composite the animated elements and the camera crop (this is what makes rendering fast enough).
- Fonts: bundle the font files. If a chosen font is missing, use the DejaVu fallbacks named in 2.3. **Never** fall back to a default sans for display text.
- Encode: `libx264 -preset slow -crf 17 -pix_fmt yuv420p -r 30`, audio AAC 192k, `+faststart`.

---

## 10. ACCURACY AND RESPONSIBILITY (non-negotiable)

- **Only verified facts.** Every name, date, time, number and quote on a card or in the VO must come from a source you cite in Stage 3. If sources conflict, say so in the script ("reportedly", "according to…").
- **Quotes** in quote cards must be **real, sourced quotes**. Never invent a quote.
- **Documents on screen are reconstructions.** Memo cards paraphrase sourced facts in telegraphic style. Don't fabricate classification markings, signatures, case numbers or letterheads that pretend to be a real leaked document. Use generic headers.
- **Real people:** use real photos only when the user uploads them or they are clearly public-domain/licensed. **Do not generate photorealistic images of identifiable real people**, and never depict a real person doing something they didn't do. Without a real photo, use a **name card** (a typed dossier card with name and role), a silhouette, or an image of the place or object instead.
- Allegations about living people must be framed as allegations, with attribution.

---

## 11. QA PASS (run on your own render before delivering; fix and re-render on any fail)

Make a contact sheet (1 frame every 2 s) and check:
- [ ] The opening frame is a `YEAR_CARD` with a rolling year; the last frames are the red title, then black.
- [ ] Every place the VO names gets a pin **on that word** (±3 frames). Every person named gets a tag or card.
- [ ] The key phrase of each document is underlined/circled **on the spoken word**.
- [ ] No moment longer than 2.5 s without a new visual event; the camera is moving in every frame.
- [ ] All memo text is readable at 1080p while in focus, and there are no typos in tags.
- [ ] `NETWORK_REVEAL` shows every earlier item **in its original position**, all strings connected.
- [ ] Colours stay inside the palette (teal / cream / black / red only). The grain, flicker, lamp pool and vignette are present.
- [ ] There are no captions of the narration, no emojis, no modern UI, and no stock-video look.
- [ ] Audio: the VO is clear, the music ducks under speech, SFX are subtle, and the master is around −14 LUFS.
- [ ] Section 10 rules are respected (sources, quotes, real-people images).

---

## 12. COMMON MISTAKES (do NOT do these)

- ❌ Slideshow cuts between full-screen images. (It's **one board** with a moving camera.)
- ❌ Items appearing at random times instead of on the spoken word.
- ❌ A clean digital look: missing grain, flicker, vignette and lamp light, or flat even lighting.
- ❌ Bright colours, gradients, neon, or a modern sans-serif for titles.
- ❌ Burned-in subtitles of the narration.
- ❌ Crowded unreadable memos (keep to 2–5 lines, big type).
- ❌ Moving items around between beats (breaks the network reveal).
- ❌ Too many stamps/circles. Emphasis loses meaning (max 2 stamps per minute, max 1 circle + 1 underline per document).
- ❌ AI images of real, identifiable people; invented quotes; unsourced claims.

---

## 13. 1-OF-1 HOUSE TOUCHES (makes the channel recognisable; always include)

1. **The lamp drifts toward the subject.** The warm light pool eases toward whatever the narrator is talking about, as if an investigator is moving a desk lamp.
2. **Evidence numbers.** Every card gets a small typed exhibit number in its corner (`EX. 01`, `EX. 02`, …) in faint mono, so the final network reveal reads like a real case file.
3. **The closing pin.** On the last word before the thesis, one final red pin pushes into the centre of the map with a soft tap, and the shadow band stops moving.

---

## 14. REFERENCE STILLS (`refs/`), what each one teaches

| File | Teaches |
|---|---|
| `01_phoenix_year_card.jpg` | YEAR_CARD: dim teal map, mono date line, serif year with side rules |
| `02_phoenix_map_circle_tag.jpg` | Map close-up, red wobble circle on the city, black mono tag |
| `03_phoenix_red_route_connect.jpg` | CONNECT: dashed red route drawing between named places |
| `04_phoenix_sepia_insert_map.jpg` | VINTAGE_2D_INSERT: sepia schematic map, red dashed path, mountain glyphs |
| `05_phoenix_silhouette_vcraft.jpg` | VINTAGE_2D_INSERT: silhouette onlookers, a flat craft with glowing lights, film scratches |
| `06_phoenix_intertitle.jpg` | INTERTITLE: double border, red corner dots, serif + mono + red rule |
| `07_phoenix_iris_wipe.jpg` | The iris wipe closing on the intertitle (circular mask to black) before returning to the board |
| `08_phoenix_reveal_photo_pinned.jpg` | REVEAL_PHOTO: card dropped on the board, shadow, slight rotation, the string anchor |
| `09_phoenix_photo_name_tags.jpg` | Photo with two type-on tags (note the `_` cursor), red leader lines and pins |
| `10_phoenix_photo_label_typeon.jpg` | Tag mid-type-on over a photo |
| `11_phoenix_doc_focus_stamp.jpg` | DOC_FOCUS + HIGHLIGHT_LINE + STAMP: underline, wobble circle, `CONTESTED` |
| `12_phoenix_photo_quote_card.jpg` | Photo + quote card pair joined by string, underline on the admission |
| `13_phoenix_network_reveal.jpg` | NETWORK_REVEAL: the whole board, every item and string, lamp pool on the map |
| `14_phoenix_thesis_still_unsolved.jpg` | THESIS: struck-through mono line, serif conclusion, red full stop |
| `15_phoenix_title_card.jpg` | TITLE_GLITCH end state: red serif title, mono subline, dim board |
| `16_nvidia_year_card.jpg` | YEAR_CARD variant with a month line |
| `17_nvidia_reveal_photo_chart.jpg` | DATA OVERLAY: a white line chart drawn over a photo, with a mono tag |
| `18_nvidia_memo_underline.jpg` | Memo with header lines and a red underline on the key line |
| `19_nvidia_dossier_circle.jpg` | Dossier card + photo pair, wobble circle |
| `20_nvidia_map_pins.jpg` | A wider map with pins across regions |
| `21_nvidia_sepia_network_map.jpg` | Sepia schematic network diagram with a red dashed link |
| `22_nvidia_silhouette_scene.jpg` | Sepia re-enactment: box buildings, silhouettes, a labelled crate, red mono label |
| `23_nvidia_money_intertitle.jpg` | STAT_CARD: big serif number + context line |
| `24_nvidia_probed_stamp.jpg` | `PROBED` stamp on a cable memo |
| `25_ghostarmy_year_card.jpg` | YEAR_CARD for a historical story: `WESTERN FRONT` / `1944` over an old Europe map, with a memo card sliding in at the top edge |

> Match these stills' **craft** (layout density, colours, type, lighting, motion language). Use them only as a style reference. Every film's content, cards and text come from the new story's verified research.
