/** One transport interface for the independent comparison scenes. */
export type EffectsView = {
    playing: () => boolean;
    toggle: () => void;
    replay: () => void;
    resetCamera?: () => void;
    speed?: HTMLSelectElement;
    timeline?: HTMLInputElement;
    busy?: () => boolean;
};
export type OrbitSettings = {yaw: number; pitch: number; distance: number; minDistance: number; maxDistance: number};
declare global {
    interface Window {
        effectsView?: EffectsView;
        effectsOrbit?: (host: HTMLElement, defaults: OrbitSettings) => {
            pose: () => Pick<OrbitSettings, 'yaw' | 'pitch' | 'distance'>;
            reset: () => void;
        };
    }
}
