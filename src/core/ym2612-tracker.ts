import type { Instrument } from './types.ts';

const DT_TABLE = [0, 1, 2, 3, 0, -1, -2, -3] as const;
const SLOT_MAP = [0x08, 0x08, 0x08, 0x08, 0x0c, 0x0e, 0x0e, 0x0f] as const;

export function insSlot(ins: Instrument): number {
  return SLOT_MAP[ins.algo & 7]!;
}

export function insCompareNoVol(ins1: Instrument, ins2: Instrument): boolean {
  if (ins1.algo !== ins2.algo || ins1.feedback !== ins2.feedback) {
    return false;
  }

  const slot = insSlot(ins1);

  if (!(slot & 1) && ins1.op[0].totalLevel !== ins2.op[0].totalLevel) return false;
  if (!(slot & 2) && ins1.op[1].totalLevel !== ins2.op[1].totalLevel) return false;
  if (!(slot & 4) && ins1.op[2].totalLevel !== ins2.op[2].totalLevel) return false;
  if (!(slot & 8) && ins1.op[3].totalLevel !== ins2.op[3].totalLevel) return false;

  for (let i = 0; i < 4; i += 1) {
    const op1 = ins1.op[i];
    const op2 = ins2.op[i];
    if (
      op1.envAttack !== op2.envAttack ||
      op1.envDecay !== op2.envDecay ||
      op1.envSustain !== op2.envSustain ||
      op1.envRelease !== op2.envRelease ||
      op1.envRelLevel !== op2.envRelLevel ||
      op1.multiple !== op2.multiple ||
      op1.detune !== op2.detune ||
      op1.envType !== op2.envType ||
      op1.rateScale !== op2.rateScale
    ) {
      return false;
    }
  }

  return true;
}

export function insFind(list: Instrument[], ins: Instrument): number {
  if (
    !ins.op[0].envAttack &&
    !ins.op[1].envAttack &&
    !ins.op[2].envAttack &&
    !ins.op[3].envAttack
  ) {
    return -1;
  }

  if (
    ins.op[0].totalLevel > 0x7e &&
    ins.op[1].totalLevel > 0x7e &&
    ins.op[2].totalLevel > 0x7e &&
    ins.op[3].totalLevel > 0x7e
  ) {
    return -1;
  }

  for (let i = 0; i < list.length; i += 1) {
    const candidate = list[i]!;
    if (
      candidate.algo === ins.algo &&
      candidate.feedback === ins.feedback &&
      candidate.id === ins.id &&
      candidate.fileId === ins.fileId &&
      insCompareNoVol(candidate, ins) &&
      candidate.op[0].totalLevel === ins.op[0].totalLevel &&
      candidate.op[1].totalLevel === ins.op[1].totalLevel &&
      candidate.op[2].totalLevel === ins.op[2].totalLevel &&
      candidate.op[3].totalLevel === ins.op[3].totalLevel
    ) {
      return i;
    }
  }

  return -1;
}

export class Ym2612Tracker {
  private readonly insChn: Instrument[] = Array.from({ length: 6 }, () => createChannelInstrument());
  private readonly insChnPrev: Instrument[] = Array.from({ length: 6 }, () => createSentinelInstrument());
  readonly instruments: Instrument[] = [];
  private dacOn = false;

  writeFm(bank: number, reg: number, val: number, fileId: number): void {
    if (!bank) {
      if (reg === 0x2b) {
        this.dacOn = (val & 0x80) !== 0;
        return;
      }

      if (reg === 0x28) {
        let ch = val & 7;
        if (ch > 3) ch -= 1;

        if (ch === 5 && this.dacOn) {
          return;
        }

        if (val & 0xf0) {
          const current = this.insChn[ch]!;
          const previous = this.insChnPrev[ch]!;
          if (!instrumentsEqual(current, previous)) {
            if (insFind(this.instruments, current) < 0) {
              this.addInstrument(current, fileId);
            }
          }
          this.insChnPrev[ch] = cloneInstrument(current);
        }
        return;
      }
    }

    if (reg < 0x30 || reg > 0xb3 || (reg & 3) === 3) {
      return;
    }

    const ch = (reg & 3) + bank * 3;
    const op = this.insChn[ch]!.op[(reg >> 2) & 3]!;

    if (reg >= 0x30 && reg < 0x40) {
      op.detune = DT_TABLE[(val >> 4) & 7]!;
      op.multiple = val & 0x0f;
      return;
    }

    if (reg >= 0x40 && reg < 0x50) {
      op.totalLevel = val & 0x7f;
      return;
    }

    if (reg >= 0x50 && reg < 0x60) {
      op.rateScale = (val >> 6) & 3;
      op.envAttack = val & 0x1f;
      return;
    }

    if (reg >= 0x60 && reg < 0x70) {
      op.envDecay = val & 0x1f;
      return;
    }

    if (reg >= 0x70 && reg < 0x80) {
      op.envSustain = val & 0x1f;
      return;
    }

    if (reg >= 0x80 && reg < 0x90) {
      op.envRelLevel = val >> 4;
      op.envRelease = val & 0x0f;
      return;
    }

    if (reg >= 0x90 && reg < 0xa0) {
      op.envType = val & 0x0f;
      return;
    }

    if (reg >= 0xb0 && reg < 0xb4) {
      this.insChn[ch]!.algo = val & 7;
      this.insChn[ch]!.feedback = (val >> 3) & 7;
    }
  }

  reset(): void {
    this.instruments.length = 0;
    this.resetChannels();
  }

  resetChannels(): void {
    for (let i = 0; i < 6; i += 1) {
      this.insChn[i] = createChannelInstrument();
      this.insChnPrev[i] = createSentinelInstrument();
    }
    this.dacOn = false;
  }

  deduplicateInstruments(): Instrument[] {
    const list = this.instruments.map(cloneInstrument);

    for (const item of list) {
      item.id = -1;
    }

    let uniqueCount = 0;
    for (let i = 0; i < list.length; i += 1) {
      const current = list[i]!;
      if (current.id >= 0) {
        continue;
      }

      current.id = uniqueCount;
      uniqueCount += 1;

      for (let j = 0; j < list.length; j += 1) {
        if (i === j) continue;
        if (insCompareNoVol(current, list[j]!)) {
          list[j]!.id = current.id;
        }
      }
    }

    for (let groupId = 0; groupId < uniqueCount; groupId += 1) {
      let bestIndex = -1;
      let bestVolume = 0;

      for (let i = 0; i < list.length; i += 1) {
        const item = list[i]!;
        if (item.id !== groupId) continue;

        const slot = insSlot(item);
        let volume = 0;
        if (slot & 1) volume += 127 - item.op[0].totalLevel;
        if (slot & 2) volume += 127 - item.op[1].totalLevel;
        if (slot & 4) volume += 127 - item.op[2].totalLevel;
        if (slot & 8) volume += 127 - item.op[3].totalLevel;

        if (volume > bestVolume) {
          bestIndex = i;
          bestVolume = volume;
        }
      }

      if (bestIndex >= 0) {
        for (let i = 0; i < list.length; i += 1) {
          if (list[i]!.id === groupId && i !== bestIndex) {
            list[i]!.id = -1;
          }
        }
      }
    }

    const result: Instrument[] = [];
    for (let groupId = 0; groupId < uniqueCount; groupId += 1) {
      const match = list.find((item) => item.id === groupId);
      if (match) {
        result.push(cloneInstrument(match));
      }
    }

    return result;
  }

  private addInstrument(source: Instrument, fileId: number): void {
    const copy = cloneInstrument(source);
    copy.fileId = fileId;
    this.instruments.push(copy);
  }
}

function createChannelInstrument(): Instrument {
  return {
    op: Array.from({ length: 4 }, () => ({
      multiple: 0,
      detune: 0,
      totalLevel: 0,
      rateScale: 0,
      envAttack: 0,
      envDecay: 0,
      envSustain: 0,
      envRelease: 0,
      envRelLevel: 0,
      envType: 0,
    })) as Instrument['op'],
    algo: 0,
    feedback: 0,
    id: 0,
    fileId: 0,
  };
}

function createSentinelInstrument(): Instrument {
  const instrument = createChannelInstrument();
  for (const op of instrument.op) {
    op.multiple = 0xff;
    op.detune = 0xff;
    op.totalLevel = 0xff;
    op.rateScale = 0xff;
    op.envAttack = 0xff;
    op.envDecay = 0xff;
    op.envSustain = 0xff;
    op.envRelease = 0xff;
    op.envRelLevel = 0xff;
    op.envType = 0xff;
  }
  instrument.algo = 0xff;
  instrument.feedback = 0xff;
  return instrument;
}

function cloneInstrument(source: Instrument): Instrument {
  return {
    op: source.op.map((op) => ({ ...op })) as Instrument['op'],
    algo: source.algo,
    feedback: source.feedback,
    id: source.id,
    fileId: source.fileId,
  };
}

function instrumentsEqual(a: Instrument, b: Instrument): boolean {
  if (a.algo !== b.algo || a.feedback !== b.feedback || a.id !== b.id || a.fileId !== b.fileId) {
    return false;
  }

  for (let i = 0; i < 4; i += 1) {
    const opA = a.op[i]!;
    const opB = b.op[i]!;
    if (
      opA.multiple !== opB.multiple ||
      opA.detune !== opB.detune ||
      opA.totalLevel !== opB.totalLevel ||
      opA.rateScale !== opB.rateScale ||
      opA.envAttack !== opB.envAttack ||
      opA.envDecay !== opB.envDecay ||
      opA.envSustain !== opB.envSustain ||
      opA.envRelease !== opB.envRelease ||
      opA.envRelLevel !== opB.envRelLevel ||
      opA.envType !== opB.envType
    ) {
      return false;
    }
  }

  return true;
}
