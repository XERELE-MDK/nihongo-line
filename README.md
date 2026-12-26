# Nihongo Line

A JLPT trainer that runs on your own network. Your PC is the server, your phones are the clients, and everything keeps working when the phone is offline. The interface is in French. Each level is a train line, each lesson a station, and Kippu, a shiba stationmaster, guides the way. The landscape follows the season, the light or dark mode and the colour theme.

## Screenshots

In a PC browser:

![Home page in a PC browser, with the expressions of the day and the N5 line](docs/screenshots/web-home.png)

In the Android app (pictures drawn by the real app on a PC, at phone size):

<table>
  <tr>
    <td align="center" width="25%"><img src="docs/screenshots/phone-card.png" alt="Back of a card: meaning, when to say it, usual reply"><br>Flashcards of expressions</td>
    <td align="center" width="25%"><img src="docs/screenshots/phone-immersion.png" alt="A dialogue at the konbini, all in Japanese"><br>Immersion</td>
    <td align="center" width="25%"><img src="docs/screenshots/phone-kanji.png" alt="Page of the kanji 時, with its strokes and its parts"><br>Kanji</td>
    <td align="center" width="25%"><img src="docs/screenshots/phone-structure.png" alt="The radical in red, the part that gives the reading in blue"><br>Kanji structure</td>
  </tr>
  <tr>
    <td align="center" width="25%"><img src="docs/screenshots/phone-lookalikes.png" alt="シ and ツ, with the strokes that differ in red"><br>Look-alike kana</td>
    <td align="center" width="25%"><img src="docs/screenshots/phone-verb.png" alt="The verb 食べる and its first forms"><br>Verbs</td>
    <td align="center" width="25%"><img src="docs/screenshots/phone-exam.png" alt="A timed question on the reading of a word"><br>Mock exam</td>
    <td align="center" width="25%"><img src="docs/screenshots/phone-night.png" alt="Home page at night: the train passes in front of a dark mountain"><br>Night, Indigo theme</td>
  </tr>
</table>

## Start

Requires Node 22.18 or newer and OpenSSL. Install and build once, and build again after each change to the code:

```bash
npm install
```

```bash
npm run build
```

Then start the server:

```bash
npm start
```

The terminal prints two addresses: one for this PC and one for the phone (`http://<pc-address>:5858/install`). The Profile page also shows a QR code.

- **Android** (8.0 or newer): download the APK from the install page. It is a native app: lessons, exams, immersion scenes and N5 to N3 voices are bundled, so it works offline at once. It installs over versions up to 2.8 and takes their progress over at the first start.
- **iPhone**: the install page explains how to trust the PC certificate, then add the app to the home screen. Safari allows offline mode only over HTTPS.
- **Any browser**: open the address. Offline mode needs `localhost` or HTTPS.

If the phone cannot reach the PC, check that both are on the same Wi-Fi. Many campus and guest networks block traffic between devices; a phone hotspot works around that.

## Content

| | N5 | N4 | N3 | N2 | N1 |
|---|---|---|---|---|---|
| Words | yes | yes | yes | yes | yes |
| Kanji with stroke order | yes | yes | yes | yes | yes |
| Grammar | 41 points | 39 points | no | no | no |
| Timed mock exam | yes | yes | no | no | no |
| Recorded voices | yes | yes | yes | phone voice | phone voice |

There is also a kana course: 104 hiragana and 123 katakana, including the sounds only foreign words use (ファ, ティ, ウィ, ヴ). The JLPT publishes no official word lists, so levels are indicative. Exam questions are original and are not official papers. Some N3 to N1 entries have no French translation in JMdict; those show English.

### Expressions

The home page opens on the day's series: 480 everyday expressions in 32 situations (welcoming, thanking, family, the weather, at the konbini, at the doctor's, on the phone, a job interview), 15 flashcards each. Every theme has three passes:

1. **Read**: from Japanese to the meaning.
2. **Listen**: the voice alone.
3. **Say**: a situation is described, and you say the expression.

Tap a card to turn it over, then slide it right if you knew it, left to see it again. The back shows the register (casual, polite, very polite), when to say it and the usual reply. Expressions then join the reviews, favourites, mistakes and search, and each one has a page to record your voice against the model.

The expressions were written for this app and checked by script for readings and romaji. No native speaker has proofread them.

### Immersion

Short scenes of daily life, entirely in Japanese: 18 dialogues, 7 at N5, 6 at N4 and 5 at N3 (at the konbini, asking the way, at the doctor's, a job interview, a radio programme). A session takes five to eight minutes and has five steps:

1. **Listen** to the whole scene, without text.
2. **Answer** three questions asked in Japanese.
3. **Read** the dialogue line by line, with the voice.
4. **Repeat** each line in the silence left for it.
5. **Speak**: play one of the two people, and have your voice checked if you like.

French stays hidden: hold the eye button for a glance. At the end, the useful words and expressions of the scene can join the reviews. **Listening bath** plays the scenes of a level one after the other for 10, 20 or 30 minutes, with nothing to touch. The profile counts the time spent in Japanese.

The dialogues were written for this app and their furigana checked by script. No native speaker has proofread them.

### Vocabulary flashcards

Under Flashcards, **Words** holds the vocabulary of every level in series of up to 21 cards. N5 and N4 words are grouped by theme (family, eating, colours, the house); N3 to N1 words follow frequency. Each series has three passes:

1. **Read**: from the Japanese word to its meaning.
2. **Listen**: the voice alone.
3. **Say**: from the French, with a sentence to complete.

The back shows the furigana, the voice at two speeds, the word used in a sentence and the meaning of each of its kanji. All N5 and N4 words have a sentence with its own voice; N3 to N1 words have none yet. Thirteen more themes cover daily life beyond the JLPT lists: months and dates, telling the time, counters, countries, fruit, vegetables, basic foods, animals, the body, appliances, toiletries, digital life and jobs. **All words** shows a whole level on one page. Studied words join the review schedule.

The sentences were written for this app and their furigana checked by script. No native speaker has proofread them.

### Kana flashcards

Hiragana and katakana have their own cards, in 28 series. Each series has three passes: reading the sign, recognizing it by ear, then writing it. The back gives the same sound in the other syllabary and a word that uses it. Lessons follow the series, each with its own exercise:

- **Long vowels**, **the small っ**, **voiced sounds** and **combined sounds**: every way to write them, the traps, and pairs of words that only this sound tells apart (おばさん, aunt, and おばあさん, grandmother), cut into beats and spoken.
- **Look-alikes**: 25 groups of signs (シ and ツ, ね, れ and わ), with the stroke that settles it in colour, plus the katakana that have a kanji for double.

### Kanji flashcards

The Flashcards tab also holds all 2,211 kanji, N5 to N1, in series of twelve. Each series has three passes:

1. **Understand**: from the kanji to its meaning.
2. **Read**: the kanji inside a word, without furigana.
3. **Write**: from the meaning, draw it in the box; the back shows the stroke order.

About 460 rare N1 kanji have no example word, so the card asks for their readings instead. Studied kanji join the reviews and turn up in a different form each time.

**All kanji** shows a whole level on one page, with the kanji already studied in green. Tap one for its strokes, readings and words.

**Kanji structure** explains how kanji are put together: the place of the radical, the four ways kanji were made, and the 194 radicals in use, ranked by how many of the app's kanji they appear in. Every kanji page shows its parts, with the radical in red. A part is marked in blue only when it still has the same Chinese reading as the kanji, which is the case for about 800 of them.

**Radical cards** teach the 120 most shared radical shapes in 10 series of 12, from the most common to the rarest. Together they cover the radical of 92% of the app's kanji. Each series has three steps: the meaning, finding the radical inside a kanji, then writing it. Shapes of one radical have their own names, so 氵 is さんずい while 水 is みず. The cards then join the review schedule.

Radical numbers and readings come from KANJIDIC2, shapes from KanjiVG. The Japanese names were compared with KANJIDIC2, Wikipedia and a Japanese reference list. The French meanings are the author's, compared with Wikipedia and the French Wiktionary. Dictionaries do not always agree on the radical of a kanji.

### Verbs

The Verbs section covers 60 common verbs and 20 forms, from ます to the causative passive. It explains the three groups, transitive and intransitive pairs, respectful and humble verbs, and spoken contractions. Each form has its rule for each group, examples and a flashcard drill with one verb of every kind. Drills stay out of the review schedule.

The choice and order of the verbs are the author's, not an official ranking. Verb groups are checked against JMdict, and the conjugations against a hand-written table in the tests.

### Video lessons

A page lists 85 videos of Julien Fontanier's free French course on YouTube, [Cours de japonais !](https://www.youtube.com/@coursdejaponais), in the order of his own plan: kana, particles, politeness, verbs, then numbers, dates and vocabulary by theme. Where the app covers the same point, video and lesson are linked both ways, and his names for the verb bases are matched with the ones used here. The app only holds titles, lengths and links. The videos need Internet. This project is not affiliated with him.

### Colour themes

Eight themes, in Profile: Vermilion, Sakura, Matcha, Indigo, Maple, Wisteria, Lagoon and Ink. Each has a light and a dark version and recolours the landscape too. The tests check that every theme is complete and that its text stays readable.

### Furigana and romaji

Two buttons above the cards hide or show the furigana and the romaji. The choice applies to the whole app and is also in Profile, where furigana can follow your level or appear on tap. Hidden furigana stay hidden on the back of the cards. Mock exams keep the furigana expected at their level.

## How it works

- `server/`: plain Node, SQLite through `node:sqlite`, HTTP on 5858, HTTPS on 5859, and UDP discovery on 5858. `PORT` and `DATA_DIR` can be overridden.
- `src/`: the web app for PC browsers and iPhone, written in TypeScript with React, Tailwind CSS, Motion for the flashcard gestures and Lucide for the icons. Study data lives in IndexedDB.
- `public/`: voices, lesson data, fonts and app icons, served as they are.
- `web/`: the compiled app, written by `npm run build` with Vite and kept out of Git. The server reads `web/` first, then `public/`.
- `mobile/lib/`: the Android app, with its screens drawn by Flutter.
- `mobile/rust/`: the engine of the Android app, in Rust: study journal, review schedule, questions and exams, search and kana input. Dart calls it through FFI.
- `mobile/android/`: a thin Kotlin layer for what only Android can do: playing voices, system voice, microphone and speech recognition. It also reads the progress of the former app, without changing it.
- Sync: every device keeps an append-only journal and exchanges missing entries. Card states are recomputed from the journal, so two offline devices never overwrite each other.
- Reviews use the FSRS-5 algorithm.
- Lessons: "I already know this" skips the questions and schedules a check three days later. Readings are typed in romaji or kana, or picked from choices (Profile setting).
- Mistakes and favourites have their own practice sessions, under Review. They leave the review schedule alone, except for cards that are already due.

### Backups

`data/` holds the profiles, the certificates and the APK signing key; Android refuses an update signed with another key. The server copies this folder once a day while it runs, to `~/.local/share/nihongo-line/backups/<date>`, outside the project. It keeps the last 30 days and the first copy of each of the last 12 months. Each copy is checked before older ones are removed.

List the copies:

```bash
npm run restore
```

To put one back, stop the server, then name the day:

```bash
npm run restore -- 2026-12-26
```

The data that was there is set aside in the backups folder. Devices then send their whole journal again, so what they studied since the backup comes back. A device linked after that backup must sign in again; it keeps its progress.

`BACKUP_DIR` changes the place, for example to a USB drive. By default the copies are on the same computer, so they do not survive a dead disk. They hold private keys: do not share them. If `DATA_DIR` is set without `BACKUP_DIR`, no copy is made.

Traffic between the phone app and the PC is plain HTTP on the local network. Use a profile code you use nowhere else.

## Develop

Keep `npm start` running for the profiles and sync, and open the address Vite prints; the page follows your edits:

```bash
npm run dev
```

Check the types and run the tests. The server tests read the compiled app, so build first:

```bash
npm run typecheck
```

```bash
npm test
```

Test the phone app on this computer, engine and screens, no phone needed:

```bash
./tools/test_mobile.sh
```

Build the APK, written to `dist/nihongo-line.apk`:

```bash
./tools/build_apk.sh
```

The phone app needs Flutter 3.44, Rust with the `aarch64-linux-android` and `armv7-linux-androideabi` targets, and the Android SDK (platform 36, build-tools, NDK). Its colour themes, look-alike kana and video list come from `src/`: after changing them, run `node tools/build_mobile_data.mjs`.

### Desktop prototype

`desktop/` is a trial of a PC app written entirely in Rust, with Slint for the window. It has the first step (read) of the 32 expression series, with furigana, the recorded voices and the same journal format and review schedule as the phone: it uses `mobile/rust/` directly. It needs Rust and, on Linux, the ALSA development files.

![Window of the prototype: the list of series on the left, a turned card on the right](docs/screenshots/desktop-prototype.png)

```bash
npm run desktop
```

Space turns the card, the right arrow means known, the left arrow brings it back later, R plays the voice again, F hides the furigana, Page up and Page down change series. The window adapts to small tiles, where the list of series gives way to the card.

It does not talk to the server yet: its answers stay in `~/.local/share/nihongo-line/desktop` and are not part of the backups. `NIHONGO_HOME` chooses another folder. Its tests go through a whole series in a window drawn in memory:

```bash
cargo test --release --manifest-path desktop/Cargo.toml
```

### Rebuilding the content

For expressions and the kana rules, edit `content/src/expressions.txt` or `content/src/kana-rules.txt`, then run `tools/build_expressions.py` and `tools/build_audio.py`. For the immersion scenes, edit `immersion.txt`, then run `tools/build_immersion.py`, `tools/build_audio.py` and `tools/build_fonts.sh`. For the example sentences and the extra word themes, edit `n5-examples.txt`, `n4-examples.txt` or `word-themes.txt`, then run `tools/build_words.py`, `tools/build_audio.py` and `tools/build_fonts.sh`. For the kanji structure and the verbs, edit `radicals.txt`, `verbs.txt`, `forms.txt` or `variants.txt` in the same folder, then run `tools/build_guide.py <raw-dir>` and `tools/build_audio.py`. For everything else, edit `content/src/*.txt`, then run `tools/build_content.py <raw-dir>`, `tools/build_guide.py <raw-dir>`, `tools/build_audio.py` (needs `edge-tts` and `ffmpeg`) and `tools/build_fonts.sh`. The raw directory must contain `n1.csv` to `n5.csv` from open-anki-jlpt-decks, `kanji.json` from kanji-data, the KanjiVG XML, and the jmdict-simplified archives extracted to `x_jmdict-fre`, `x_jmdict-examples-eng` and `x_kanjidic2-all`.

Voices are synthesized with Microsoft's online voices through `edge-tts`, an unofficial client. Check the terms before redistributing the audio files.

## Credits

JMdict and KANJIDIC2 (EDRDG, CC BY-SA 4.0), KanjiVG (Ulrich Apel, CC BY-SA 3.0), open-anki-jlpt-decks (MIT), kanji-data (MIT), React, Vite, Tailwind CSS, Motion and qrcode-generator (MIT), Lucide (ISC), Flutter (BSD 3-Clause), Rust, Slint (Royalty-free License 2.0), rodio (MIT or Apache-2.0), Nunito, Baloo 2 and Zen Kaku Gothic New (OFL).

## License

The code and the lessons written for this app are under the [MIT license](LICENSE). It does not cover what comes from others:

- Dictionary data, kanji strokes, word lists and fonts keep the licenses named in the credits. Data drawn from JMdict, KANJIDIC2 and KanjiVG stays under CC BY-SA: name the source and share changes to it under the same license.
- The voices in `public/audio/` were made with Microsoft's online voices. Their reuse depends on Microsoft's terms.
