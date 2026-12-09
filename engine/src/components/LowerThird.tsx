import React from 'react';
import { F } from '../fonts.ts';
import type { LowerThird as LowerThirdT } from '../schema.ts';
import { C, M } from '../theme.ts';
import { easeInCubic, prog } from '../timing.ts';
import { AtBaseline, RisingWords, TypedLine, risingDone, typedDone } from './text.tsx';

const SUB = 40; // white line size
const SUB_LH = 48;

/**
 * The signature device: big coral serif-italic title at lower left, small white typed line under it.
 * No box, no bar, no stroke. Fixed in screen space (it does not scale with the camera push).
 */
export const LowerThird: React.FC<{ spec: LowerThirdT; t: number; from: number; to: number }> = ({ spec, t, from, to }) => {
  const small = spec.variant === 'bottomLeftSmall';
  const x = spec.x ?? (small ? 55 : 222);
  const size = spec.size ?? (small ? 75 : spec.variant === 'stat' ? 168 : 128);
  const color = spec.color ?? C.coral;
  const lines = Array.isArray(spec.coralText) ? spec.coralText : [spec.coralText];
  const pitch = Math.round(size * 0.9);
  // Variants with a line under the coral sit a little higher so the block stays in the lower third.
  const baseline = spec.baselineY ?? (small ? 1035 : spec.variant === 'threeLine' || spec.variant === 'stat' ? 760 : spec.variant === 'whiteAbove' ? 770 : 728);
  const firstBaseline = baseline - (lines.length - 1) * pitch;
  const capH = size * 0.7;

  const at = spec.at ?? from + M.titleDelay;
  const hasTop = !!spec.topWhiteLine;
  // Order of arrival: top white line types, coral rises, bottom / typed line types.
  const coralAt = hasTop ? at + Math.min(0.3, (spec.topWhiteLine!.length / M.typeCps) * 0.6) : at;
  const lineAt = (i: number): number => (i === 0 ? coralAt : risingDone(lines[i - 1], lineAt(i - 1)) - M.wordRise + M.wordStagger);
  const coralDone = risingDone(lines[lines.length - 1], lineAt(lines.length - 1));
  const underAt = spec.variant === 'default' ? Math.max(at + (M.typeDelay - M.titleDelay), coralDone - 0.02) : coralDone + 0.05;

  const outAt = spec.outAt ?? to - M.exitGap;
  const exit = easeInCubic(prog(t, outAt - M.exitDur, M.exitDur));
  if (exit >= 1 || t < at) return null;

  const shadow = '0 1px 16px rgba(0,0,0,0.20)';
  const under = spec.variant === 'default' ? spec.typedLine : spec.bottomWhiteLine;
  // Deep descenders (g j p q y) on the last coral line would touch the line under it: give it 8 px more air.
  const underGap = /[gjpqy]/.test(lines[lines.length - 1]) ? Math.round(58 + size * 0.0625) : 58;
  void typedDone;

  return (
    <div style={{ position: 'absolute', inset: 0, opacity: 1 - exit, transform: `translateY(${(exit * 26).toFixed(2)}px)` }}>
      {hasTop ? (
        <AtBaseline x={x + 4} baselineY={firstBaseline - capH - 30} family={F.typed} size={SUB} lineHeight={SUB_LH} style={{ textShadow: shadow }}>
          <TypedLine text={spec.topWhiteLine!} t={t} at={at} width={900} />
        </AtBaseline>
      ) : null}
      {lines.map((line, i) => (
        <AtBaseline key={i} x={x} baselineY={firstBaseline + i * pitch} family={F.title} italic size={size} style={{ textShadow: shadow }}>
          <RisingWords text={line} t={t} at={lineAt(i)} size={size} color={color} />
        </AtBaseline>
      ))}
      {under ? (
        <AtBaseline x={x + 2} baselineY={baseline + underGap} family={F.typed} size={SUB} lineHeight={SUB_LH} style={{ textShadow: shadow }}>
          <TypedLine text={under} t={t} at={underAt} width={spec.variant === 'default' ? 620 : 900} />
        </AtBaseline>
      ) : null}
    </div>
  );
};
