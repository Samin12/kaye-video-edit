import React from 'react';
import { AbsoluteFill, Audio, Sequence, cancelRender, continueRender, delayRender, staticFile } from 'remotion';
import { loadFonts } from './fonts.ts';
import { autoDucks, type Chapter as ChapterT, type RenderProps, type Segment } from './schema.ts';
import { SegContext, dbToGain, easeInOutSine, lerp, prog } from './timing.ts';
import { M } from './theme.ts';
import { Camera } from './segments/Camera.tsx';
import { StepCard } from './segments/StepCard.tsx';
import { EditorialTitleCard } from './segments/EditorialTitleCard.tsx';
import { DotMatrixDiagram } from './segments/DotMatrixDiagram.tsx';
import { ComparisonTable } from './segments/ComparisonTable.tsx';
import { CreamShowcase } from './segments/CreamShowcase.tsx';
import { SideBySide } from './segments/SideBySide.tsx';
import { ClaudeDemo } from './segments/ClaudeDemo.tsx';
import { ProofSpotlight } from './segments/ProofSpotlight.tsx';
import { Broll } from './segments/Broll.tsx';
import { Roadmap } from './segments/Roadmap.tsx';

const FontGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = React.useState(false);
  const [handle] = React.useState(() => delayRender('kaye fonts'));
  React.useEffect(() => {
    loadFonts()
      .then(() => {
        setReady(true);
        continueRender(handle);
      })
      .catch((e) => cancelRender(e));
  }, [handle]);
  return ready ? <>{children}</> : null;
};

function body(seg: Segment, ch: ChapterT): React.ReactNode {
  switch (seg.kind) {
    case 'camera':
      return <Camera {...seg.props} />;
    case 'stepCard':
      return <StepCard {...seg.props} />;
    case 'editorialTitleCard':
      return <EditorialTitleCard {...seg.props} />;
    case 'dotMatrixDiagram':
      return <DotMatrixDiagram {...seg.props} />;
    case 'comparisonTable':
      return <ComparisonTable {...seg.props} />;
    case 'creamShowcase':
      return <CreamShowcase {...seg.props} />;
    case 'sideBySide':
      return <SideBySide {...seg.props} />;
    case 'claudeDemo':
      return <ClaudeDemo {...seg.props} />;
    case 'proofSpotlight':
      return <ProofSpotlight {...seg.props} />;
    case 'broll':
      return <Broll {...seg.props} />;
    case 'roadmap':
      return <Roadmap {...seg.props} arollPlaying={seg.arollMode === 'play'} chapterLevels={ch.roadmapLevels} />;
    default: {
      const never: never = seg; // a new kind must be wired in here, or tsc fails
      return never;
    }
  }
}

/** Everything in whole frames, so picture, voice and face circle can never drift apart. */
function plan(ch: ChapterT) {
  const f = (s: number) => Math.round(s * ch.fps);
  let paused = 0;
  const segs = ch.segments.map((s) => {
    const from = f(s.from);
    const to = f(s.to);
    const arollFrame = f(ch.arollStartSec) + from - paused;
    if (s.arollMode === 'pause') paused += to - from;
    return { seg: s, from, to, arollFrame };
  });
  // Voice runs: stretches between paused segments.
  const runs: { from: number; to: number; arollFrame: number }[] = [];
  for (const s of segs) {
    if (s.seg.arollMode === 'pause') continue;
    const last = runs[runs.length - 1];
    if (last && last.to === s.from) last.to = s.to;
    else runs.push({ from: s.from, to: s.to, arollFrame: s.arollFrame });
  }
  const mutes = segs.filter((s) => s.seg.arollMode === 'mute').map((s) => ({ from: s.seg.from, to: s.seg.to }));
  return { segs, runs, mutes };
}

/** Music gain at chapter time t: base level, dips (0.35 s fades around each), chapter fade in / out. */
function musicGain(ch: ChapterT, t: number): number {
  const m = ch.music!;
  let g = dbToGain(m.volumeDb);
  const ducks = [...m.ducks, ...autoDucks(ch).map((d) => ({ ...d, volumeDb: -99, fadeSec: M.duckFade }))];
  for (const d of ducks) {
    const w = Math.min(prog(t, d.from - d.fadeSec, d.fadeSec), 1 - prog(t, d.to, d.fadeSec));
    if (w > 0) g = lerp(g, dbToGain(d.volumeDb), easeInOutSine(w));
  }
  if (m.fadeInSec > 0) g *= prog(t, 0, m.fadeInSec);
  if (m.fadeOutSec > 0) g *= 1 - prog(t, ch.durationSec - m.fadeOutSec, m.fadeOutSec);
  return g;
}

export const Chapter: React.FC<RenderProps> = ({ chapter: ch, media }) => {
  const { segs, runs, mutes } = React.useMemo(() => plan(ch), [ch]);
  const fps = ch.fps;
  const voice = dbToGain(ch.arollVolumeDb);
  const voiceGain = (t: number) => {
    let g = voice;
    for (const m of mutes) g *= 1 - Math.min(prog(t, m.from - 0.04, 0.04), 1 - prog(t, m.to, 0.04));
    return g;
  };
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <FontGate>
        {segs.map(({ seg, from, to, arollFrame }, i) => (
          <Sequence key={i} from={from} durationInFrames={to - from} name={`${seg.kind}${seg.id ? ` ${seg.id}` : ''}`}>
            <SegContext.Provider value={{ from: from / fps, to: to / fps, arollAt: arollFrame / fps, arollSrc: ch.arollVideo, faceCrop: ch.faceCrop, media }}>
              <AbsoluteFill style={{ overflow: 'hidden' }}>{body(seg, ch)}</AbsoluteFill>
            </SegContext.Provider>
          </Sequence>
        ))}
      </FontGate>

      {ch.arollVideo && media[ch.arollVideo]?.hasAudio
        ? runs.map((r, i) => (
            <Sequence key={`v${i}`} from={r.from} durationInFrames={r.to - r.from} name="voice" layout="none">
              <Audio src={staticFile(ch.arollVideo!)} trimBefore={r.arollFrame} volume={(f) => voiceGain((r.from + f) / fps)} />
            </Sequence>
          ))
        : null}

      {ch.music ? (
        <Audio
          src={staticFile(ch.music.src)}
          trimBefore={Math.round(ch.music.startSec * fps)}
          loop={ch.music.loop}
          loopVolumeCurveBehavior="extend"
          volume={(f) => musicGain(ch, f / fps)}
        />
      ) : null}

      {ch.sfx.map((x, i) => {
        const info = media[x.src];
        const len = Math.min(x.durationSec ?? Infinity, info ? info.durationSec - x.startSec : 10);
        const frames = Math.max(1, Math.round(len * fps));
        const g = dbToGain(x.volumeDb);
        return (
          <Sequence key={`x${i}`} from={Math.round(x.at * fps)} durationInFrames={frames} name="sfx" layout="none">
            <Audio src={staticFile(x.src)} trimBefore={Math.round(x.startSec * fps)} volume={(f) => (x.durationSec ? g * (1 - prog(f / fps, len - 0.08, 0.08)) : g)} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
