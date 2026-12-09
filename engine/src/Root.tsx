import React from 'react';
import { Composition } from 'remotion';
import { Chapter } from './Chapter.tsx';
import type { RenderProps } from './schema.ts';

// The runner always passes real props; this placeholder only lets the bundle evaluate.
const EMPTY: RenderProps = {
  chapter: {
    chapterId: 'empty',
    fps: 30,
    width: 1920,
    height: 1080,
    durationSec: 1,
    arollVideo: null,
    arollStartSec: 0,
    arollVolumeDb: 0,
    faceCrop: { cx: 900, cy: 372, size: 700 },
    music: null,
    sfx: [],
    roadmapLevels: null,
    segments: [],
  },
  media: {},
};

export const Root: React.FC = () => (
  <Composition
    id="Chapter"
    component={Chapter as unknown as React.FC<Record<string, unknown>>}
    width={1920}
    height={1080}
    fps={30}
    durationInFrames={30}
    defaultProps={EMPTY as unknown as Record<string, unknown>}
    calculateMetadata={({ props }) => {
      const ch = (props as unknown as RenderProps).chapter;
      return { durationInFrames: Math.max(1, Math.round(ch.durationSec * ch.fps)), fps: ch.fps, width: ch.width, height: ch.height };
    }}
  />
);
