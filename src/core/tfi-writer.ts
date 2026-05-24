import type { Instrument } from './types.ts';

export function serializeTfi(ins: Instrument): Uint8Array {
  const data = new Uint8Array(42);
  let offset = 0;

  data[offset++] = ins.algo;
  data[offset++] = ins.feedback;

  for (let opIndex = 0; opIndex < 4; opIndex += 1) {
    const op = ins.op[opIndex]!;
    data[offset++] = op.multiple;
    data[offset++] = op.detune + 3;
    data[offset++] = op.totalLevel;
    data[offset++] = op.rateScale;
    data[offset++] = op.envAttack;
    data[offset++] = op.envDecay;
    data[offset++] = op.envSustain;
    data[offset++] = op.envRelease;
    data[offset++] = op.envRelLevel;
    data[offset++] = op.envType;
  }

  return data;
}
