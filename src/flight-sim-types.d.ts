/** Scene-space positions; velocities and engine targets are metres per second. */
export type Vector = number[];

export type Pose = {
    curvature?:number;
    spaceFrame?:number[][];
    region?: number;
    eye: Vector;
    right: Vector;
    up: Vector;
    back: Vector;
};

export type FlightState = Pose & {
    mechaBody?:Pick<Pose,'right'|'up'|'back'>&{slew?:number};
    hullGrip?: {owner:string;point:Vector;normal:Vector;heading:Vector;pitch:number;aimYaw?:number;phase:'attached'|'launching';launchTime:number;hopTime?:number;distance:number;height:number;speed:number;footHeights?:number[]};
    velocity: Vector;
    rates: Vector;
    ramp: Vector;
    throttle: number;
};
export type Profile = {
    mecha?: boolean;
    mechaMuzzle?: Vector;
    mechaGunLength?: number;
    name: string;
    role: string;
    damp: number;
    rotdamp: number;
    maxVelocity: Vector;
    rotationTime: Vector;
    rearVelocity: number;
    forwardAccel: number;
    forwardDecel: number;
    slideAccel: number;
    slideDecel: number;
    overclockSpeed: number;
    afterburnerVelocity: Vector;
    afterburnerAccel: number;
    species?: string;
    hull?: number;
    shield?: number;
    powerOutput?: number;
    defaultWeapons?: string[];
    afterburnerFuel?: number;
    afterburnerBurnRate?: number;
    afterburnerRecoveryRate?: number;
    gunMounts?: number;
    primaryBankMounts?: number[];
    gunMountSource?: {model: string; sha256: string};
};
export type FlightInput = {
    lookDelta?: number[];
    side?: number;
    vertical?: number;
    pitch?: number;
    yaw?: number;
    roll?: number;
    boost?: boolean;
};
export type Demand = FlightInput & {
    throttle: number | null;
    throttleRate: number;
    stop?: boolean;
    fire: boolean;
    secondary?:boolean; countermeasure?:boolean; nextMissileBank?:boolean;
};
/** Complete legal control request shared by evaluation pilots and replay. */
export type PilotInput = Required<Omit<FlightInput, 'lookDelta'>> & { throttle: number; fire: boolean };
export type OpponentStyle = 'baseline'|'aggressor'|'interceptor'|'passer'|'fso-pursuit'|'fso-breaker';
