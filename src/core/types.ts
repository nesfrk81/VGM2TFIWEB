export interface Operator {
  multiple: number;
  detune: number;
  totalLevel: number;
  rateScale: number;
  envAttack: number;
  envDecay: number;
  envSustain: number;
  envRelease: number;
  envRelLevel: number;
  envType: number;
}

export interface Instrument {
  op: [Operator, Operator, Operator, Operator];
  algo: number;
  feedback: number;
  id: number;
  fileId: number;
}

export interface TfiPatch {
  index: number;
  name: string;
  data: Uint8Array;
}

export interface ExtractResult {
  versionMajor: number;
  versionMinor: number;
  patches: TfiPatch[];
}

export interface LoadedVgm {
  data: Uint8Array;
  versionMajor: number;
  versionMinor: number;
}

export function createEmptyOperator(): Operator {
  return {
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
  };
}

export function createEmptyInstrument(): Instrument {
  return {
    op: [createEmptyOperator(), createEmptyOperator(), createEmptyOperator(), createEmptyOperator()],
    algo: 0,
    feedback: 0,
    id: 0,
    fileId: 0,
  };
}

export function instrumentsEqual(a: Instrument, b: Instrument): boolean {
  if (a.algo !== b.algo || a.feedback !== b.feedback || a.id !== b.id || a.fileId !== b.fileId) {
    return false;
  }

  for (let i = 0; i < 4; i += 1) {
    const opA = a.op[i];
    const opB = b.op[i];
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
