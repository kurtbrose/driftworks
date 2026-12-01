import type { Asteroid, Ship } from '../types';
import type { FlightView } from '../../experiments/types';
import type { TerrainHit } from '../flight-combat-types';
import type { Demand, FlightState, Vector } from '../flight-sim-types';

export type SessionEnvironment = {
    preparePlayerStep?:(state:FlightState,controls:Demand,dt:number)=>void;
    /** Optional seed for a reproducible mission asteroid. */
    seed?: number;
    terrainHit: TerrainHit;
    visibilityHit?:TerrainHit;
    /** Direction and returned normalized point are in the asteroid body frame. */
    surfaceFrame: (asteroid: Asteroid, direction: Vector) => {
        point: Vector;
    };
    onGunshot: () => void;
    onMissileLaunch?:()=>void;
    onImpact: () => void;
};
export type Snapshot = FlightView & {
    asteroid: Asteroid;
    mothership: Ship;
    contact: boolean;
};
