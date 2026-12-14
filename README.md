# English Adventure – Degree of Comparison (Stage 4)

Project continues the existing Stage 1/2 HTML Canvas game. No build process or framework is required.

## Run the game
- Open `index.html` in a modern browser (Chrome/Edge/Firefox).
- If browser file restrictions prevent loading custom images/audio, run a local static server from the project folder, e.g. `python -m http.server 8000`, then open `http://localhost:8000`.
- Select **Play**, choose one of the three characters, then select **Mulai Bermain**. The game supports five levels, Lucky Blocks, quizzes, coins, enemies, hazards, lives, score, progress saves and the final victory state.

## Controls
- Keyboard: A/Left, D/Right, Space/W/Up to jump, Esc/P to pause.
- Touch devices: on-screen left, right and jump buttons appear for narrow/coarse-pointer devices. Play on mobile in landscape; the game requests orientation lock when supported and shows a rotate prompt in portrait.
- Touch buttons use pointer events and support holding movement.

## Folder structure
```text
english-adventure/
  index.html
  README.md
  css/style.css
  js/
    main.js       # gameplay loop, state, quiz flow, score and level progression
    map.js       # map data and canvas drawing
    player.js    # keyboard/touch input, player movement and character rendering
    physics.js   # collision and gravity helpers
    quiz.js      # quiz bank
    ui.js        # menu, HUD, settings and overlay UI
    sound.js     # customizable audio bank and volume/mute control
  assets/
    characters/   # default player and optional custom sprites
    sounds/      # replaceable MP3 files
    backgrounds/ # reserved for future custom background art
    objects/     # reserved for future object art
```

## Character selection
Choose Sumbul, Purnomo, or Adventurer on the character-selection screen. Their transparent images are stored in `assets/characters/`. Replace the corresponding PNG to customize a skin. Characters have idle movement, a running bounce, a jump tilt, and a brief hit flash.

## Custom sound effects and music
- Effects are preloaded into small playback pools and decoded through Web Audio after the first Play gesture to reduce playback delay.
- Replace MP3 files in `assets/sounds/` without changing game JavaScript.
- Each sound has a dedicated wrapper function in `js/sound.js` (e.g. `GameSound.jump()`, `GameSound.coin()`).
- Sound is unlocked after pressing Play, since browsers block autoplay before a user gesture.
- Settings includes a volume slider and mute toggle. Missing or blocked audio never stops gameplay.
- The included sounds are generated placeholder tones/melody, not professionally recorded effects. Replace them with your own MP3s for the final release.

Files: `jump.mp3`, `coin.mp3`, `lucky-block.mp3`, `correct-answer.mp3`, `wrong-answer.mp3`, `player-hit.mp3`, `game-over.mp3`, `level-complete.mp3`, `background-music.mp3`.

## Add quiz questions
- Open `js/quiz.js` and add a question object to `QuizBank`.
- Keep the object shape consistent with the existing bank: `level`, `q`, `a` (four answer strings), `correct` (zero-based index in the original answers array), and `exp` (explanation).
- Levels 1–5 correspond to Positive, Comparative, Superlative, mixed Grammar Challenge, and Final Challenge.
- Questions are shuffled at presentation time. Avoid HTML in question strings; the quiz displays plain text.

## Map design (js/map.js)
Setiap level punya layout sendiri di `LEVEL_DATA` (bagian atas `js/map.js`). Tiap entri memakai koordinat tile (1 tile = 32 px):

| Field | Arti |
|-------|------|
| `pits: [[a,b]]` | lubang di tanah dari kolom a sampai b (maks. 3 tile agar bisa dilompati) |
| `pipes: [[kolom, tinggi]]` | pipa selebar 2 tile (tinggi 2–3 tile) |
| `groups: [[kolom, baris, 'B?B', koinDiAtas?]]` | deretan Brick (`B`) dan Lucky Block (`?`); baris 9 = bisa dipukul dari tanah |
| `ledges: [[kolom, baris, panjang]]` | platform rendah (baris 10) yang bisa diinjak dengan satu lompatan |
| `raises: [[a,b,tinggi]]` | dataran tinggi/gunung (tanah dinaikkan) |
| `spikes: [[a,b]]` | duri di lantai |
| `enemies: [kolom]` | musuh berpatroli di kolom ±2 (lantai harus rata) |
| `moving` + `pitsMoving` | platform bergerak sebagai jembatan di lubang lebar (6 tile) |
| `coins: [[kolom, baris, jumlah]]` | koin tambahan; koin di atas lubang/pipa/ledge dibuat otomatis |

Aturan fisika yang dipakai: lompatan penuh ±118 px (±3.7 tile), jarak lompatan ±150 px (±4.7 tile), tinggi karakter 34 px.
- Lucky Block dan Brick adalah tile **solid**: dipukul dari bawah memicu kuis (sekali per blok) dan blok memantul; bisa diinjak dari atas.
- Ruang di bawah platform minimal 2 tile agar karakter bisa lewat.
- Jarak antar rintangan (lubang/pipa/duri) minimal 3 tile bebas supaya ada ruang mendarat dan mengambil ancang-ancang.
- Tangga dan bendera di akhir level sama untuk semua level.

## Add a level
- Tambahkan entri baru di `LEVEL_DATA` (`js/map.js`), nama level di `js/main.js` (`names`) dan `js/ui.js`, logika unlock di `js/main.js`, serta soal kuis level tersebut di `js/quiz.js`.
- Jumlah Lucky Block per level sebaiknya tidak melebihi jumlah soal level itu (saat ini 10 soal/level).

## Local save
The game uses browser LocalStorage key `englishAdventureSave` for unlocked level and best score. Character appearance is controlled directly by the `PLAYER_ART_MODE` code constant and is not stored in LocalStorage. Clearing browser storage resets progress/settings.

## Stage 4 notes
- Canvas game world retains fixed logical resolution 800×480 and scales to the viewport. Touch controls are an overlay on the game stage. Mobile gameplay is designed for landscape, requests orientation lock when supported, and displays a rotate prompt in portrait.
- Player collision dimensions are kept independent from character artwork. Character skins are selected before gameplay and have animated movement feedback.
- JavaScript syntax and map-layout checks passed; a complete interactive browser playthrough on physical mobile hardware was not performed in this environment.
- Degree of Comparison PPT was not present in the original project package; quiz questions remain based on the provided topic list, not slide-specific examples.

## Gerbang Kuis (Quiz Gate)
- Di setiap level ada **gerbang terkunci** (kolom 137, `GATE_COL` di `js/map.js`) tepat sebelum tangga dan bendera. Gerbang adalah tile solid setinggi layar, jadi tidak bisa dilompati.
- Gerbang hanya terbuka setelah **semua Lucky Block** di level itu dijawab (benar atau salah, blok yang sudah dijawab ditandai centang). Jumlah blok dihitung otomatis dari data level.
- Notifikasi (`UI.toast`): misi di awal level, progres setiap selesai menjawab (`Lucky Block 2/4`), peringatan + gerbang bergetar saat pemain menabrak gerbang terkunci, dan pesan "GERBANG TERBUKA" saat semua soal terjawab. HUD juga menampilkan `Quiz ? n/total`.
- Lucky Block digambar ulang dengan gaya glossy (gradien, bevel, pantulan kaca, kilatan menyapu, aura, dan kilau bintang) di `drawLuckyBlocks` pada `js/map.js`.
