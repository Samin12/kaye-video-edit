import React from 'react';
import { Freeze, Img, Loop, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import type { FaceCircle as FaceCircleT } from '../schema.ts';
import { M } from '../theme.ts';
import { easeOutCubic, prog, useClock } from '../timing.ts';

/**
 * One picture source, image or video (the runner tells us which). Videos start at `startSec`, either
 * loop or hold their last frame when the segment outlasts them, and are silent unless `volume` is set.
 */
export const Media: React.FC<{
  src: string;
  startSec?: number;
  loop?: boolean;
  fit?: 'cover' | 'contain';
  volume?: number | ((frame: number) => number); // linear gain; omitted = muted
  style?: React.CSSProperties;
  position?: string; // object-position
}> = ({ src, startSec = 0, loop = false, fit = 'cover', volume, style, position = 'center' }) => {
  const { media } = useClock();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const info = media[src];
  const css: React.CSSProperties = { width: '100%', height: '100%', objectFit: fit, objectPosition: position, display: 'block', ...style };
  if (!info) throw new Error(`no media info for ${src} (was it declared in the chapter JSON?)`);
  if (info.kind === 'image') return <Img src={staticFile(src)} style={css} />;

  const trimBefore = Math.round(startSec * fps);
  // Leave two frames of safety at the tail: decoders are not exact about the last frame.
  const available = Math.max(1, Math.floor((info.durationSec - startSec) * fps) - 2);
  const css2 = css;
  if (loop && available > 1) {
    return (
      <Loop durationInFrames={available} layout="none">
        <OffthreadVideo src={staticFile(src)} trimBefore={trimBefore} muted={volume === undefined} volume={volume} style={css2} />
      </Loop>
    );
  }
  // Not looping: when the segment outlasts the clip it holds the last frame. The hold is always
  // silent (a frozen frame must never repeat a slice of sound), and the sound fades over the last
  // three frames before it.
  if (frame >= available) {
    return (
      <Freeze frame={available - 1}>
        <OffthreadVideo src={staticFile(src)} trimBefore={trimBefore} muted style={css2} />
      </Freeze>
    );
  }
  const tail = (f: number) => Math.max(0, Math.min(1, (available - f) / 3));
  const vol = volume === undefined ? undefined : typeof volume === 'number' ? (f: number) => volume * tail(f) : (f: number) => volume(f) * tail(f);
  return <OffthreadVideo src={staticFile(src)} trimBefore={trimBefore} muted={vol === undefined} volume={vol} style={css2} />;
};

/** Aspect ratio (w / h) of a media file. */
export const useAspect = (src: string | undefined): number => {
  const { media } = useClock();
  const info = src ? media[src] : undefined;
  return info && info.height > 0 ? info.width / info.height : 16 / 9;
};

/**
 * The speaker's face in a circle, cropped from the A-roll at the time this segment is playing.
 * No border, no shadow. Fades and scales up over 0.33 s, starting 0.15 s after the cut.
 */
export const FaceCircle: React.FC<{ spec: FaceCircleT | undefined; defaults?: { x: number; y: number; size: number } }> = ({ spec, defaults = { x: 1682, y: 864, size: 314 } }) => {
  const { t, from, arollAt, arollSrc, faceCrop, fps } = useClock();
  if (!spec || !arollSrc) return null;
  const o = typeof spec === 'object' ? spec : {};
  const size = o.size ?? defaults.size;
  const cx = o.x ?? defaults.x;
  const cy = o.y ?? defaults.y;
  const at = o.at ?? from + M.faceDelay;
  const p = easeOutCubic(prog(t, at, M.faceIn));
  if (p <= 0) return null;
  const k = size / faceCrop.size; // source px -> circle px
  return (
    <div
      style={{
        position: 'absolute',
        left: cx - size / 2,
        top: cy - size / 2,
        width: size,
        height: size,
        borderRadius: '50%',
        overflow: 'hidden',
        opacity: p,
        transform: `scale(${(0.72 + 0.28 * p).toFixed(4)})`,
        background: '#1a1512',
      }}
    >
      <OffthreadVideo
        src={staticFile(arollSrc)}
        trimBefore={Math.round(arollAt * fps)}
        muted
        style={{ position: 'absolute', width: 1920 * k, height: 1080 * k, left: -(faceCrop.cx - faceCrop.size / 2) * k, top: -(faceCrop.cy - faceCrop.size / 2) * k, maxWidth: 'none' }}
      />
    </div>
  );
};
