# Audio and mix spec

How the sound of a Kaye-style tutorial is built: the voice mastered alone, music well under it, effects on the graphics, and every chapter joined with zero drift. Every number here was measured on a finished 17-minute, 7-chapter video.

## The order of operations

Do these in this order. Each step assumes the one before it.

1. **Tight cut the talking head.** Remove silences, breaths, false starts and stumbles at whole frames. The result is the A-roll.
2. **Export the voice-only stem** of that cut: 48 kHz WAV or FLAC, the voice and nothing else.
3. **Master the voice alone with Auphonic** (`scripts/auphonic_voice.py master`).
4. **Finalize it** to the A-roll's exact timing and length (done by `master`, or `finalize` on its own).
5. **Split it** into one stem per chapter at whole video frames (`split`).
6. **Render each chapter** with the engine. The render carries the A-roll's own sound; that is fine.
7. **Remix each chapter** (`scripts/remix_audio.py mix`): a sample-exact replica of the engine's mix with the Auphonic voice swapped in, music at house level, effects, and clip sound.
8. **Join the chapters** (`scripts/concat_master.py render`) and let it verify itself.

## Why the voice is mastered alone

Run Auphonic on the voice stem **before** any music or effects exist.

- Auphonic's leveler rides gain on everything it hears. With music in the file it pumps the bed up in every pause.
- Speech isolation (the denoiser) treats music as noise and chews it.
- Dialog loudness targets the voice. With a bed in the file, the target is wrong.

Music and effects are added afterwards by `remix_audio.py`, at fixed gains, so they never move.

## Auphonic settings (voice only)

| Setting | Value |
|---|---|
| Filtering | on, `autoeq` |
| Leveler | on, `broadcast` mode, speech strength 100, music/speech classifier on |
| Loudness | normalize on, target -16 LUFS, method `dialog` |
| Denoise | on, `speech_isolation`, amount auto |
| De-breath | 12 |
| De-reverb, de-hum | off (0) |
| Cutters (silence, filler, cough, music) | off: the cut is already tight, and Auphonic must not change the length |
| Output | WAV 24-bit |

The key is read from `$AUPHONIC_API_KEY` or `~/.config/auphonic/api_key` and is never printed.

## Finalize: 0 ms, fixed level, exact length

Auphonic's output can start a few samples early or late. `finalize`:

1. Measures the lag against the original voice at three points (speech-band cross-correlation, with an envelope cross-check). The lag must be the same at all three, or it stops.
2. Shifts the Auphonic WAV by exactly that many samples.
3. Applies a linear gain, then a true-peak-safe limiter, iterating until the file reads **-14.7 LUFS (plus or minus 0.1)** with **true peak at or under -1.5 dBTP**.
4. Trims or pads to the **exact sample count** of the original.
5. Re-measures: every lag probe must be 0 samples, and the sample counts must match.

## Frame math

At 30 fps and 48 kHz, one video frame is exactly **1600 samples**. Every cut, chapter boundary and segment edge sits on a whole frame, so every audio edge sits on a multiple of 1600. Chapter stems are sliced at `frame x 1600`; a chapter of N frames has exactly `N x 1600` samples.

## Levels

| Element | Level | Notes |
|---|---|---|
| Voice (mastered) | about -14.7 LUFS integrated | Loud, flat, dry, close. The reference stays inside a 1.4 LU range. |
| Music bed | **-26 dB** gain under the voice (a bed mastered near -14 LUFS) | Set `music.volumeDb` to -26, or pass `--music-db -26` to the remix. |
| Music in the cold open | **-28 dB** | The hook has to cut through on phone speakers. |
| Music under a step card | duck to -99 | The typing is heard alone. |
| Music under a clip with its own sound | auto-muted | `creamShowcase.playVideoAudio` and `sideBySide.audio` mute the bed with 0.35 s fades. No duck needed. |
| Sound effects | -18 to -24 dB | On graphics only: titles, pops, clicks, typing, the red X. Never on camera cuts. |
| Chapter mix | -14.75 LUFS (left alone inside -15.0 to -14.5) | Leveled once by `remix_audio.py`. |
| AAC true peak | at or under -1.8 dBTP before limiting | If the 320k AAC encode would peak higher, a -2.0 dB limiter at 4x oversampling is applied. |
| Final master | about -14.8 LUFS, true peak about -1.7 dBTP | Measured on the finished video. |

**Why -26, not -14:** with a typical lo-fi bed at -14 dB, the music sits only about 11 LU under the voice. On a laptop that is fine. On a phone it competes with every word. Viewers do not notice music that is 4 to 6 dB quieter; they do notice music that is too loud.

## The remix is a replica, then a swap

`remix_audio.py` rebuilds the engine's own audio in numpy, frame by frame: the voice in runs around `"pause"` segments, mute fades under `"mute"` segments, the music bed with its ducks and fades, every effect with its tail fade, and clip sound with its 70 ms edges. Remotion holds a volume per video frame, and so does the replica.

Prove the replica with `remix_audio.py null` (replica with the A-roll's own sound against the engine's render): the residual should be far below the signal. Then `mix` swaps in the Auphonic voice. On the reference build the remix was bit-identical to the battle-tested version (maximum sample difference 0.0).

The remix checks itself: the WAV has exactly `frames x 1600` samples, the muxed MP4 has exactly the render's frame count, the music is silent under every clip that plays its own sound, and the new mix lines up with the render's own audio within 1 ms. (The render carries the unprocessed voice, so a cross-correlation against the Auphonic voice can wobble by a few samples even when the timing is identical; that is why the remix allows 1 ms, while the master check below allows nothing.)

## 0 ms drift: the master

Every AAC stream carries encoder padding (priming samples at the start, padding at the end). Concatenate chapter MP4s with the concat demuxer, or let ffmpeg follow the audio length, and each join adds a few milliseconds. By chapter 7 the lips are visibly late.

`concat_master.py` never trusts container durations:

- **Picture:** each chapter is cut to exactly its frame count with `trim=end_frame=N,setpts=PTS-STARTPTS`, the cuts are concatenated, and the result is encoded once (H.264 High, CRF 16, yuv420p, BT.709 tagged, constant 30 fps).
- **Sound:** built in numpy from each chapter's **lossless** remix WAV (one AAC generation in total): exactly `N x 1600` samples per chapter, a 10 ms fade out and in at each internal join (no clicks), then encoded once to AAC 320k and forced to the exact sample count with `atrim=end_sample` and `apad=whole_len`.
- **Verify:** frame count equals the sum of the chapters, the audio and video durations match, and two lag probes per chapter (middle, and 3 s before its end) compare the master against that chapter's own file. **Every probe must be 0 samples.** A mid-frame PSNR per chapter confirms the picture.

## Checklist before you call it done

- [ ] Auphonic ran on the voice-only stem, with every cutter off.
- [ ] `finalize` reported `samples_match: true` and `lag_all_zero: true`.
- [ ] Chapter stems: `ALL CHAPTERS OK`.
- [ ] Every chapter passes `node engine/render_chapter.mjs <chapter> --check` with 0 errors.
- [ ] Music at -26 (cold open -28), ducked to -99 under step cards, auto-muted under clips.
- [ ] Intro mic adjustments or false starts are covered by the cold open hold, not left in the A-roll.
- [ ] Each remix report: correct sample and frame counts, mute checks ok, sync within 1 ms.
- [ ] Master verify: `frames_ok: true`, `drift_all_zero: true`, about -14.8 LUFS.
- [ ] `<master>.chapters.txt` starts at 0:00, has at least 3 chapters, each at least 10 s.
- [ ] Watch the first 30 s, every join, and the last 30 s with headphones.
