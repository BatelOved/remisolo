# Remisolo

A piano-learning app for the iPad and a 61-key keyboard. You learn to read notes and play songs side by side, with feedback on every note while you play.

**Open it:** https://bateloved.github.io/remisolo/

![Playing Für Elise live](docs/screenshots/live.jpg)
![Results that say what to work on](docs/screenshots/results.jpg)

## What it does

- **Today's 15 minutes:** a ready-made session with a warm-up, note reading, a song and something you already know. Then keep going as long as you like.
- **Path:** 43 short lessons, from finding middle Do to Für Elise.
- **Songs:** 44 public-domain pieces in 96 versions, from easy to full.
  - **Live** listens, marks each note and gives a score. A mistake never stops the song.
  - **Practice** shows only the sheet music. It doesn't listen or score.
- **Practice tools:** notes, ear training, warm-ups, a two-minute reading test, and free play with recording.
- **Progress:** daily streak, points, weekly goals, a map of the notes you know, and charts. 50 points can cover a missed day.
- **Note names:** Do Re Mi or C D E, in Settings.

## Set it up on an iPad

1. Install [MIDIWeb Browser](https://apps.apple.com/app/midiweb-browser/id6757226617) and open the address above. Safari works too, but only with the microphone.
2. Connect the piano with a USB data cable. Without a cable, the app listens through the microphone.
3. Run **Settings > Check my piano** once.

Your progress belongs to the browser you use, so stay with one. You can move it with a backup in Settings.

The app needs an internet connection to open. Songs and sounds load at the start.

## Cable or microphone

The cable is exact, chords included, and the app always prefers it. The microphone is good with single notes and less reliable with chords, noise or a loud backing band. When the app isn't sure what it heard, it says so and doesn't count it against you.

## Privacy

- The microphone is on only while you play something that needs it, and never while a cable is connected. The app shows when it is on.
- Sound is analyzed on the iPad. It is never saved or sent. Recordings keep the notes, not the sound.
- Practice data stays on the iPad. There are no accounts, ads or tracking, and the app loads nothing from other sites.

## For developers

Plain JavaScript modules, with no build step.

| Folder | Contents |
|---|---|
| `js/core` | Song notation parser |
| `js/engine` | Cable input, note recognition from the microphone, scoring |
| `js/audio` | Piano sound, player, metronome, backing band |
| `js/music` | Songs, lessons, warm-ups. Edit `source/`, then run `node js/music/source/make.mjs` |
| `js/coach` | Practice log, streak, daily plan, progress |
| `js/ui`, `css` | Screens and sheet music |

```sh
python3 -m http.server          # then open http://localhost:8000
npm test                        # logic tests
node tools/check-music.mjs      # checks every song and lesson
node tests/ui-smoke.mjs         # walks every screen, needs Playwright
```

Fonts, sounds and other third-party material are listed with their licenses in the app under Settings and next to the files.
