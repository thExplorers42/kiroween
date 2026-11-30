# The face

The JOCKY mouth looks wrong because of how it was made, not because Cap placed the bubble badly. Fix the clip, then drop it on the camera track with the audio removed.

## What shipped

A 19.2 second webcam clip (1280×720, about 33 fps) was looped to the length of the narration, converted to 25 fps, and run through Wav2Lip GAN (`wav2lip_gan.pth`) in 20 second chunks. The run used a fixed face box (`--box 194 624 480 793`), `--nosmooth`, `--resize_factor 1`, and 16 kHz mono audio. The chunks were concatenated. The picture became `camera.mp4`. The Wav2Lip audio was thrown away. The film voice is the original system-audio track.

That pipeline has four separate problems.

1. **The mouth is a 96×96 paste.** Wav2Lip draws the lips at that size and composites them back. On a full frame it can pass. Cap then shows the face at size 20 and enlarges it during zooms (`zoomSize` 60, `scaleDuringZoom` 0.7). The paste is what the viewer is looking at.
2. **The head repeats every 19 seconds.** Blinks, a look down, and a small sway come back on a clock that has nothing to do with the sentence. A five minute talk on a twenty second loop reads as a loop even when one frame looks fine.
3. **The chunks restart the mouth.** Every 20 seconds the model starts cold. The jaw pops at those cuts.
4. **`--nosmooth` plus a hard box.** The box never follows a nod, and smoothing is off, so the patch jitters against the cheeks and the hair. The source also changes frame rate from ~33 to 25 on the way in, so the head motion is already stepped.

Wav2Lip is still a useful sync check. It is the wrong camera for a film where the face is enlarged.

## Order to try

Do these in order. Stop at the first result the human will sit through at the zoomed bubble size.

### 1. A real read

Record the speaker saying the `spoken` lines, looking at the lens. One clip per line is better than one five minute hold: the mouth can close between lines, and a bad line can be redone alone.

If their voice is allowed to be the narration, use that recording as picture and sound. Skip a lip model. This is the only method that has teeth, breath, and blinks in the same place as the words.

If the film must keep the TTS voice, play that voice in their ear and have them speak along. The mouth is already close. A model then only has to nudge it. Feed the model the TTS audio and this new picture.

Record at a constant 25 or 30 fps, 720p or 1080p, even light on the face, hair off the lips. Headphones can stay. A bright window behind the head costs you the jaw. The JOCKY source looks down and away from the lens. The next one looks into it.

### 2. LatentSync 1.6, when a GPU is available

This is the local replacement for Wav2Lip when the picture already exists and the voice is TTS. ByteDance's model, open source. It keeps identity (the same person, headphones, room) and draws a sharper mouth than a 96×96 paste.

- One pass for the whole timeline, or one pass per voice line. Do not cut the job into 20 second chunks.
- About 40 denoising steps, DeepCache off, when you want the master. 20 steps is the preview.
- Constant frame rate in, same frame rate out. Match the Cap camera to that rate.
- A clip shorter than the film gets used once per line, then a neutral frame (mouth closed, from the source) is held in the gaps. Do not loop a 19 second take across the whole runtime.
- Watch it at the zoomed bubble size, full screen, on a sentence with plosives (`p`, `b`, `m`) and on a silence. The mouth should be closed when the voice is quiet.

MuseTalk 1.5 is the faster local model (Tencent). Use it to see whether the timing is right. Its face drifts off the person more than LatentSync. Ship LatentSync when both are available. Ship MuseTalk when the GPU cannot finish LatentSync before the review.

SadTalker, Hallo, and EchoMimic animate a still photo. This film already has a person on camera. Those models replace them with a generated head. Leave them for a film that only has a portrait.

### 3. A hosted model, when there is no GPU

Sync.so (their current sync model) and the lip-sync modes in Kling or Hedra take a face video plus the voice and return a clip. Use them for the open and the close, which is where the face is actually watched. Ask before any paid call. The key stays in the terminal, never in the repo or the chat.

### 4. Wav2Lip, only as a check

Run it on one line, look at the mouth full screen, and discard it as the camera if the lips are soft. If a deadline forces it into the film:

- `wav2lip_gan.pth`, smoothing on, no fixed box unless the face truly never moves. If you do pin a box, draw it on a frame and include the chin.
- Keep the source frame rate. Skip the 33-to-25 conversion until after the model.
- No 20 second concat. If memory forces chunks, overlap them by half a second and crossfade. A hard concat is the pop.
- Leave `zoomSize` near the resting size so Cap does not magnify the paste. The JOCKY jump from 20 to 60 is what makes this model obvious.

A GFPGAN or CodeFormer pass on the mouth makes skin look plastic and does not put the teeth back. Skip it.

## How the clip sits in Cap

- The camera file is silent. The voice stays on system audio at its original rate (the JOCKY mix is 48 kHz). The 16 kHz file is only what Wav2Lip consumes.
- Face on for the open and the close. Through a long diagram, hide the camera or hold a closed-mouth frame. A working mouth for every sentence of a five minute diagram is where a loop gets caught.
- `backgroundBlur` stays off. Blur behind a soft mouth makes the paste edge louder.
- Preview three frames before opening Studio: a plosive, a vowel in the middle of a word, and a pause. If the jaw is soft, or the blink repeats on a rhythm you can count, do the next method up the list. Do not tune Cap's shadow to hide it.

What the stress test could not prove about the face is in [Residual risk](STRESS_TEST.md#residual-risk).
