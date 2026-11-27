export type OpticalRay={eye:number[];direction:number[];region:number;originRegion:number;active:boolean;l:number;p:number;b:number;phase:number;radial:number[];tangent:number[]};
export type FiringSolution={direction:number[];distance:number;time:number;point:number[];region:number};
export type JadeSystem={planetRadiusKm:number;planetMassKg:number;planeNormal:number[];observer:number[];frame:number[][];moons:{name:string;diameterKm:number;orbitKm:number;phaseDeg:number;position:number[]}[]};
export type TargetStatus = {id: string; shield: number; hull: number; shieldTrail: number; hullTrail: number; shieldAge: number; hullAge: number; flash: number; time: number};
export type ImpactCueSnapshot = {from:number;to:number;blend:number;stage:string;transitioning:boolean;queued:number;flashAge:number};
export type SkyFrameState = {style:number;exposure:number;impactTime:number;impactMotion:number;gasTime:number;cueMode:boolean;cue:ImpactCueSnapshot};
import type { Asteroid, Ship, World, DriftworksNamespace } from '../src/types';
export type FlightMission = {
    version:1; id:string;
    emptySpace?:boolean; weaponsDisabled?:boolean; combatSandbox?:boolean;
    title:string; heading:string; subtitle:string; hint:string;
    units:{distanceScale:number;distanceLabel:string;distanceWord:string;speedScale:number;speedLabel:string;speedWord:string;radarKilometers:boolean};
    teams:{ally:{status:string;target:string;radio:string};enemy:{status:string;target:string;radio:string}};
    comms:{calls:Record<string,string[]>;named:Record<string,string[]>;friendlyAddress:string[];hostileAddress:string[];ambientCast:boolean};
    portraits:{folder:string;cast:string};
    sky:{environment?:string;linkedEnvironments?:string[];sourceEnvironment?:string;connection?:WormholeLink;hyperbolic?:number;wormhole?:boolean;thinShell?:boolean;kind:string;gasGiant?:boolean;jadeSystem?:JadeSystem;rimeSurface?:string;bakedImpact?:boolean;cubeFaces?:string[];cubeStages?:string;features:{asset:string;yaw:number;pitch:number;roll:number;widthDeg:number;gain:number}[]};
    asteroidBulk?:[number,number,number,number];
    scenery:MissionScenery[];
    encounter:{reinforcements?:{launchModel:string;rosterSplit:number;launchSeconds:number;launchSpeed:number}|null;craftModels?:string[];kind:string;count:number;immediate:boolean;callsigns:string[];spawn:{backRadii:number;altitudeMeters:number}};
    opening:{text:string;speakerIndex:number;channel:string}[];
};
export type MissionScenery={kind:string;asset:string;scale?:number;anchor?:[number,number];offset?:[number,number];placements?:{model:string;x:number;y:number;size:number;yaw:number;decal?:{asset:string;centerZ:number;radius:[number,number];height:number;arc:number}}[]};
export type RoadsideCatalog={version:number;binary:string;bytes:number;models:Record<string,{parts:{offset:number;count:number;color:[number,number,number]}[]}>};
export type MissionOverrides = {
    version?:1; title?:string;heading?:string;subtitle?:string;hint?:string;
    emptySpace?:boolean; weaponsDisabled?:boolean; combatSandbox?:boolean;
    units?:Partial<FlightMission['units']>;
    teams?:{ally?:Partial<FlightMission['teams']['ally']>;enemy?:Partial<FlightMission['teams']['enemy']>};
    comms?:Partial<FlightMission['comms']>;portraits?:Partial<FlightMission['portraits']>;
    asteroidBulk?:FlightMission['asteroidBulk'];
    sky?:Partial<FlightMission['sky']>;scenery?:FlightMission['scenery'];
    encounter?:Partial<FlightMission['encounter']>;opening?:FlightMission['opening'];
};
/** Scene-space positions; velocities and engine targets are metres per second. */
export type Vector = number[];
export type AegisSurfaceFinish = {shader?:number;atlas?:string;uv:number[];color:[number,number,number];plainUV:[number,number]}|null;
export type AegisFlightAsset = {
    name:string; lengthMeters:number; source:string;
    surface?:{atlas:string;batches:AegisSurfaceFinish[];turrets?:AegisSurfaceFinish[][]};
    batches:{color:[number,number,number];vertices:number[]}[];
    interiors?:{kind:string;color:[number,number,number];vertices:number[];finish:AegisSurfaceFinish}[];
    modules?:{id:string;type:string;position:Vector}[];
    hangars?:{id:string;position:Vector;halfWidth:number;halfHeight:number}[];
    engines?:{id:string;position:Vector;batches:{color:[number,number,number];vertices:number[];finish?:AegisSurfaceFinish}[]}[];
    turrets:{id:string;kind:'heavy'|'point-defense';position:Vector;side:number;batches:{color:[number,number,number];vertices:number[]}[]}[];
};
export type AegisFlightRig = {
    setMountAim?:(index:number,yaw:number,elevation:number)=>void;
    spawnPlayer?:(camera:Pose)=>FlightState;
    setSurfaceDetail?:(enabled:boolean,scope?:'turrets')=>void;
    reset:(combat?:Combat)=>void;
    step:(dt:number,view:FlightView)=>void;
    geometry:(camera?:Pose)=>Batch[];
    effects:(pose:Pose,shields?:boolean)=>Batch[];
    readout:()=>string;
    hit:(a:Vector,b:Vector,bolt?:Bolt)=>Vector|null;
    damage?:(point:Vector,amount:number,combat:Combat,region?:number)=>boolean;
    components?:()=>{id:string;kind:string;hp:number;maxHp:number;position:Vector}[];
    telemetry:()=>{seconds:number;contacts:number;launches:number;shots:number;hits:number;mounts:{yaw:number;elevation:number;side:number;kind:string;targetId:string;shots?:number;aimPoint?:Vector}[];capitals?:{team:string;position:Vector;heading:number;velocity?:Vector;angularVelocity?:number;integrity:number;shots:number;hits:number}[]};
};
export type AegisVisualPart=Readonly<{id:string;kind:string;position:Vector;hp:number;maxHp:number}>;
export type AegisSimulation=Required<Pick<AegisFlightRig,'setMountAim'|'reset'|'step'|'readout'|'hit'|'damage'|'components'|'telemetry'>> & {
    observeRounds:(observer:((a:Vector,b:Vector,bolt:Bolt,hit:Vector|null,heavy:boolean,view:FlightView)=>void)|null)=>void;
    visualState:()=>{
        asset:AegisFlightAsset;unarmed:boolean;origin:Vector;team:string;
        mounts:Readonly<{source:AegisFlightAsset['turrets'][number];yaw:number;elevation:number;guns:Guns}>[];
        parts:AegisVisualPart[];
        shieldHits:{point:Vector;time:number;heavy:boolean}[];
        impactHits:{point:Vector;time:number}[];
        linkedShots?:boolean;seconds:number;bridgeMetric:boolean|'thin-shell';
    };
};
export type FlightStudiesHost={
    readonly watch:ReturnType<ExperimentModules['flightWatch']['create']>|null;
    readonly paused:boolean;readonly texturesReady:boolean;
    activeMission:FlightMission;aegis:AegisFlightRig|null;
    diagnostics:ReturnType<ExperimentModules['flightDiagnostics']['mount']>;
    get:ElementsGetter;host:HTMLElement;pause:()=>void;resume:()=>void;
    presentation:ReturnType<ExperimentModules['flightPresentation']['mount']>;
    shipStretching:HTMLInputElement|null;view:()=>Snapshot;
};
export type AegisCapitalState={team:'ally'|'enemy';position:Vector;heading:number;velocity:Vector;integrity:number;region?:number;mainBatteryClear?:boolean};
export type AegisBatteryTarget={id:string;position:Vector;velocity:Vector;region:number;integrity:number};
export type AegisRigOptions={batteryTargets?:(combat:Combat)=>AegisBatteryTarget[];state:AegisCapitalState;opponent:AegisCapitalState;opponentRig?:AegisFlightRig;unarmed?:boolean;bridge?:boolean};
export type Pose = {
    curvature?:number;
    spaceFrame?:number[][];
    region?: number;
    eye: Vector;
    right: Vector;
    up: Vector;
    back: Vector;
};
export type MechaHullFrame={id:string;position:Vector;heading:number;velocity:Vector;angularVelocity?:number;integrity:number};
export type MechaHullSurface={owner:string;point:Vector;normal:Vector;localPoint:Vector;localNormal:Vector};
export type MechaHullEnvironment={frames:()=>MechaHullFrame[];query:(frame:MechaHullFrame,a:Vector,b:Vector)=>MechaHullSurface|null;footQuery?:(frame:MechaHullFrame,a:Vector,b:Vector)=>MechaHullSurface|null;capture?:(frame:MechaHullFrame,state:FlightState,height:number)=>MechaHullSurface|null};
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
export type DuelOptions = {
    allyHull?: string; enemyHull?: string;
    opponentStyle?: OpponentStyle;
    start?: 'headOn'|'crossing'|'tail'|'turning'|'opening';
    category?: 'perfect'|'human';
    flavor?: 'novice'|'practiced'|'expert';
    seed?: number;
    skill?: number;
    duration?: number;
    profile?: number;
    opponentProfile?: number;
    weapon?: number;
    opponentWeapon?: number;
    unshielded?: boolean;
    missiles?:boolean;
};
export type DuelReplay = {
    version:number; policy:string; observation:string; cadence:number;
    options:Required<DuelOptions>; inputs:PilotInput[];
};
export type Duel = {
    advance:(elapsed:number, inputStream?:PilotInput[])=>DuelSummary;
    summary:()=>DuelSummary;
    replay:DuelReplay; player:FlightState; enemy:Craft; combat:Combat; guns:Guns;
};
export type DuelSummary = {
    ticks:number; seconds:number; done:boolean; outcome:string;
    category:string; flavor:string; skill:number; start:string; seed:number; profile:string; weapon:string;
    playerHull:number; playerShield:number; opponentHull:number; opponentShield:number;
    playerMaxHull:number; playerMaxShield:number; opponentMaxHull:number; opponentMaxShield:number;
    opponentProfile:string; opponentWeapon:string; unshielded:boolean; opponentStyle:OpponentStyle;
    allyHull:string; enemyHull:string;
    playerShots:number; opponentShots:number; longestDry:number;
    metrics:{playerOpportunities:number;opponentOpportunities:number;playerDamageSteps:number;opponentDamageSteps:number;modeChanges:number;minRange:number;maxRange:number;rangeIntegral:number;attackSeconds:number;extendSeconds:number;rearThreatSeconds:number;separations:number;progressEscapes:number};
};
export type StudyConfig = {
    styles?:OpponentStyle[];ships:number[];weapons:number[];starts:NonNullable<DuelOptions['start']>[];pilots:('perfect'|'novice'|'practiced'|'expert')[];skills:number[];
    seeds:number;seed:number;duration:number;pairing:'mirror'|'all'|'anchor';defenses:'retail'|'unshielded'|'paired';
};
export type StudyCase = {id:string;options:DuelOptions};
export type StudyRow = {id:string;options:Required<DuelOptions>;summary:DuelSummary};
export type StudyManifest = {policy:string;cadence:number;replaySchema:number;hashes:Record<string,string>};
export type StudyMessage = {kind:'ready';total:number;manifest:StudyManifest}|{kind:'rows';rows:StudyRow[]}|{kind:'done'}|{kind:'error';message:string};
export type StudyWorkerScope = {window:unknown;DRIFTWORKS_TEST_MODE:boolean;importScripts:(...files:string[])=>void;onmessage:((event:MessageEvent<StudyConfig>)=>void)|null;postMessage:(message:StudyMessage)=>void};
export type Weapon = {
    flags?: string[];
    name: string;
    speed: number;
    fireWait: number;
    lifetime: number;
    damage: number;
    shieldFactor: number;
    armorFactor: number;
    length: number;
    headRadius: number;
    tailRadius: number;
    energyConsumed: number;
    color: Vector;
    color2: Vector;
};
export type Bolt = {
    visibilityProbe?:boolean;
    missile?:boolean;
    trail?:{position:Vector;region:number;age:number}[];
    curvature?:number;
    opticalRay?: OpticalRay;
    region?: number;
    position: Vector;
    direction: Vector;
    weapon: Weapon;
    age: number;
    team?: string;
};
export type Impact = {
    trail?:{position:Vector;region:number;age:number}[];
    warhead?:boolean;
    region?: number;
    destruction?: boolean;
    velocity?: Vector;
    position: Vector;
    age: number;
    scale?: number;
};
export type GunVisualOptions={mode:string;radius:number;exposure:number;compactHeads?:boolean;wakes?:boolean;layeredImpacts?:boolean;barrelHeat?:boolean;impactLight?:boolean};
export type Guns = {
    bolts: Bolt[];
    impacts: Impact[];
    cooldown: number;
    fired: number;
    hits: number;
};
export type TerrainHit = ((start: Vector, end: Vector, bolt?:Bolt) => Vector | null) & {allRegions?:boolean;onImpact?:(point:Vector,bolt:Bolt,combat:Combat)=>void};
export type Hit = {
    fraction: number;
    point: Vector;
    model?: Model;
    local?: Vector;
    normal?: Vector;
};
export type HullHit = Hit & {
    model: Model;
    local: Vector;
    normal: Vector;
};
export type Scorch = {
    modelId: string;
    layers: number[][];
};
export type ArtCraft = {
    convoyModel?:string;
    modelId?:string;
    index: number;
    pose: Pose & {
        velocity: Vector;
        throttle: number;
    };
    team?: string;
    artWave?: number;
    scorches?: Scorch[];
    hp?: number;
    age?: number;
};
export type CollisionShape = { kind: 'sphere'; radiusM: number } | { kind: 'model'; modelId: string };
export type Craft = ArtCraft & {
    missileRack?:import('./missile-types').MissileRack;
    convoyBattle?:{front:number;wing:number;slot:number};
    convoyRaider?:{breakUntil?:number;commitUntil?:number;wing:number;slot:number;role:'strike'|'cover';cargoId:string;stage:'form'|'attack'|'defend'|'extend';holdUntil:number;runAt:number;fired:number};
    plotArmor?: boolean;
    battleZone?: {id:number;center:Vector;radiusM:number;returning?:boolean};
    hangarLaunch?:{remaining:number};
    controller: 'input' | 'ai';
    collision: CollisionShape;
    hitFlash?: number;
    id: string;
    callsign: string;
    pose: FlightState;
    profile: Profile;
    mechaDefender?: {home:Vector;anchorId?:string;homeOffset?:Vector;phase:number;targetTimer:number;retreatUntil:number};
    mechaAim?: FlightState;
    hp: number;
    maxHp: number;
    shield?: number;
    maxShield?: number;
    weaponIndex?: number;
    pilot: string;
    skill: number;
    mode: string;
    opponentStyle?: OpponentStyle;
    extensionGoal?: Vector;
    gunGoal?: Vector;
    gunValid?: boolean;
    reentryGoal?: Vector;
    opportunityHold?: number;
    noProgress?: number;
    maneuverAt?: number;
    breakCooldown?: number;
    breakReason?: string;
    separations?: number;
    progressEscapes?: number;
    decision: number;
    until: number;
    goal: Vector;
    guns: Guns;
    damagedAt: number;
    wingEngagedUntil?: number;
    fire: boolean;
    targetId: string | null;
    retarget: number;
    nearMissAt?: number;
};
export type Wreck = ArtCraft & {
    id: string;
    axis: Vector;
    spin: number;
    age: number;
};
export type RadioEvent = {
    kind: string;
    victim: string;
    team: string;
    index?: number;
    killer?: string | null;
    serial: number;
    time: number;
    wave: number;
};
export type EvacuationState = {scene:number;line:number;wait:number;elapsed:number;quiet:number;departure:number;complete:boolean;reserve:Craft[];origin:[number,number,number]};
export type ConvoyHit = {shipIndex:number;shipId:string;fraction:number;point:Vector;normal:Vector};
export type ConvoyAsset = {variants:Record<string,{collision?:Model['hullIndex'];manifest:string[];tankerPods?:number;cargoSlots?:number;engineMouths?:number[][];batches:{offset:number;count:number;color:[number,number,number];textured:boolean;roughness:number;metallic:number;emissive:number[];emissiveIntensity:number}[]}>};
export type ConvoyPacket = {name:string;center:Vector;ship:string;pilot:string;id:string;portrait:number;voice:number};
export type ConvoyReceptionShip={id:string;callsign:string;position:Vector;heading:number};
export type EvacuationCapital=AegisCapitalState & {id:string;callsign:string;present?:boolean;remote?:boolean};
export type ConvoyPortal={position:Vector;opensAt:number;closesAt:number;spawned:boolean;normal?:Vector;radiusM?:number};
export type DirectorAttention={phase:'settling'|'combat'|'cooling'|'rest'|'ready';quiet:number;rest:number;restDuration:number;beat:number;lastPlayerShots:number;lastHostileShots:Record<string,number>;lastHull:number;lastShield:number;lastCargoHull:number;radioBusy:boolean};
export type FleetEvacuation={coverGoal:Vector;warningAt:number|null;incidentAt:number|null;bombardUntil:number;withdrawalAt:number|null;phase:'patrol'|'warning'|'ambush'|'defense'|'rescue'|'extraction'|'complete';capitals:EvacuationCapital[];nextWaveAt:number;waves:number;reserves:number;entry:Vector;rally:Vector;rescueAt:number;bastionClearAt:number;exit:ConvoyPortal & {normal:Vector;radiusM:number};guns:Guns;nextSalvo:number;salvos:number;capitalHits:number;route:Vector;cruise:Vector};
export type ConvoyRaid={id:number;phase:'hold'|'approach'|'engage'|'regroup'|'withdraw'|'departed';leaderId:string;until:number;offset:Vector;packet:number;createdAt:number;committedAt:number;passes:number};
export type ConvoyBattleOrder={id:string;kind:'assist'|'intercept'|'escort';front:number|null;packet:number;targetId:string;position:Vector;label:string;priority:number;since:number};
export type ConvoyBattleState={fronts:{id:number;name:string;offset:Vector;center:Vector;packet:number;radiusM:number;allies:number;enemies:number;alliedHull:number;released:boolean}[];nextAssessment:number;nextDispatch:number;order:ConvoyBattleOrder|null;pending:boolean;lastCall:number};
export type ConvoyState = {evacuation?:FleetEvacuation;navigation?:import("../src/types").FleetFormation;coverage?:Record<string,number[]>;nextCoverage?:number;elapsed:number;speedMps:number;destinationY:number;complete:boolean;raidStarted:boolean;arrivalPortal?:ConvoyPortal;battle?:ConvoyBattleState;arrivalFleet:ConvoyReceptionShip[];raids:ConvoyRaid[];director:{attention:DirectorAttention;phase:'opening'|'patrol'|'contact'|'threatened'|'under-fire'|'recovery';raids:number;reservePlanned:boolean;overload:number;withdrawn:number;events:{wing:number;kind:string}[];nextRaidAt:number;pressure:number;lastHull:number;lastDamageAt:number;quietSince:number;patrol:number;stationAt:number;waypoint:{kind:'patrol'|'intercept'|'assist'|'escort';label?:string;front?:number|null;packet:number;position:Vector;targetId:string|null}|null};radio:{wait:number;opening:number;said:string[];phase:'arrival'|'cruise'|'combat'|'damage-report'|'complete';report:number;chat:number;chatTurn:number};ships:{id:string;packet:number;callsign:string;model:string;slot:Vector;position:Vector;velocity:Vector;forward?:Vector;hull:number;maxHull:number;arrived:boolean}[]};
export type ShotSpace=boolean|'thin-shell'|number|{links:WormholeLink[];time:number};
export type PortalSkyView={position:Vector;radius:number;sky?:number|string;localSky?:number|string;other?:PortalSkyView};
export type Combat = {
    missilesEnabled?:boolean;
    missileState?:import('./missile-types').MissileState;
    wormholes?:WormholeLink[];
    convoy?:ConvoyState;
    scramble?:{beat:number;radio:number};
    evacuation?:EvacuationState;
    rosterNext?:{ally:number;enemy:number};
    replacementSerial?:number;
    reinforcementOrigin?:Vector;
    reinforcementDirection?:Vector;
    hangarSupport?:boolean;
    openingStep: number;
    opponentStyle?: OpponentStyle;
    player: Craft;
    configured: boolean;
    useHullModels?: boolean;
    hullModels?: { ally: string; enemy: string };
    mode: string;
    roundOver: boolean;
    enabled: boolean;
    time: number;
    wave: number;
    countdown: number;
    enemies: Craft[];
    wrecks: Wreck[];
    kills: number;
    shield: number;
    hull: number;
    maxHull?: number;
    maxShield?: number;
    lastHit: number;
    hitFlash: number;
    dead: boolean;
    targetId: string | null;
    targetLocked?: boolean;
    slots: string[];
    slotTimer: number;
    flashes: Impact[];
    radioEvents: RadioEvent[];
    radioSerial: number;
    playerKills: number;
    nearMissAt?: number;
    terrainScorches?: Vector[];
    onTerrainImpact?: (point: Vector) => void;
};
export type HullTree = {min:number[];max:number[];offsets:number[]|null;left:HullTree|null;right:HullTree|null};
export type Model = {
    hullIndex?: {version:1;vertexCount:number;sourceHash:string;radius:number;tree:HullTree};
    gunMounts?:Vector[];engineMounts?:number[][];
    id: string;
    name: string;
    triangles: number;
    vertices: number[];
    texturedVertices?: number[];
    texture?: string;
};
export type Pack = {
    missionOnly?:boolean;
    id: string;
    author: string;
    license: string;
    url: string;
    models: Model[];
};
// Signed proper metres and outward unit radial in the canonical (region 0) chart.
export type HullTransit = {proper:number;normal:Vector};
export type WormholeLife={initialOpen?:boolean;opensAt?:number;closesAt?:number;openSeconds?:number;closeSeconds?:number;transition?:{at:number;from:number;to:number;duration:number}};
export type WormholeLink={lifecycle?:WormholeLife;id:string;mouths:[{space:number;position:number[];radius:number;sky:string},{space:number;position:number[];radius:number;sky:string}]};
export type RenderPlacement={visible?:boolean;portalClip?:number[];clipPlane?:number[];region?:number;lensCenter?:number[];lensRadius?:number;lensTransit?:HullTransit};
export type Batch = {
    independent?:boolean;
    placement?:RenderPlacement;
    portalClip?:number[];clipPlane?:number[];
    /** Placement triples for native GPU instancing; dynamicInstances marks changing poses. */
    instanceOffsets?:Float32Array;
    instanceCargoSeeds?:Float32Array;cargoSeed?:number;instanceRights?:Float32Array;instanceForwards?:Float32Array;instanceUps?:Float32Array;
    dynamicInstances?:boolean;
    /** Whole-body axial Fermi placement; radius and model-local origin use scene units. */
    hyperbolicRadius?:number;
    hyperbolicFrame?:Float32Array;
    hyperbolicLocalOrigin?:Vector;hyperbolicLocalBasis?:Float32Array;
    lensTransit?:HullTransit;
    shieldGlow?:boolean;shieldWaves?:number;
    projected?:boolean;lensRadius?:number;lensCenter?:number[];
    region?: number;
    basis?: Float32Array;
    scale?: number;
    origin?: [number,number,number];
    rotation?: number;
    staticGeometry?: boolean;
    asteroidId?: string;
    vertices: Float32Array;
    normalUV?: Float32Array;
    normalTexture?: HTMLImageElement;
    bakedDocking?: Float32Array;
    gunLights?: Float32Array;
    gunHeat?: number;
    rigLights?: import('../src/types').RigLighting[];
    color: [
        number,
        number,
        number
    ];
    opacity?: number;
    finish?: number;
    texture?: HTMLImageElement;
    stride?: number;
    paint?: Vector;
};
export type Images = Map<string, HTMLImageElement>;
export type Appearance = {
    allyArt: string;
    enemyArt: string;
    shipImages: Images;
    paint: Record<string, Vector | undefined>;
};
export type Comparison = {
    mode: string;
    flat: boolean;
    scale: number;
    mothership: boolean;
    actors: boolean;
};
export type Scene = ReturnType<NonNullable<DriftworksNamespace['scene3d']>['create']>;
export type RenderStats = {
    scene: ReturnType<Scene['getRenderStats']>;
    sky: {
        drawCalls: number;
        triangles: number;
        points: number;
        meshes: number;
        materials: number;
    };
};
export type ShieldEnvelope={profiles:{x:number;w:number;lo:number;hi:number}[];version:number;source:string;sha256:string;parameters:{rings:number;sides:number;inflation:number;gunRadius:number;heavyRadius:number};vertices:number[];indices:number[];anchors:{vertex:number;patches:number[][]}[]};
export type CapitalShieldFrame={envelope:ShieldEnvelope;target:number[];mode:string;strategy:string;submission?:string;bend:number;impacts:{anchor:number;age:number;heavy:boolean}[]};
export type ShieldDisc = {box:number[];waves:number[];depth:number;degrees?:number;own?:boolean;glow?:boolean};
export type FlightView = {
    world: World;
    state: FlightState;
    combat: Combat;
    guns: Guns;
    /** Presentation-only observer camera and own craft; never passed to combat. */
    camera?: Pose;
    observerCraft?: ArtCraft;
};
export type FlightGuideBatch = {path:FlightPathSample[];born:number;lifetime:number;width:number;phase:number;style:string};
export type FlightPathSample = {seconds:number;distance:number;pose:Pose};
export type EllisCue = {region:number;distance:number;gap:number;proximity:number;near:boolean;entered:boolean;exited:boolean;crossed:boolean;flash:number};
export type HudView = FlightView & Appearance & {
    /** Presentation coordinate normalization; defaults to physical world scale. */
    distanceScale?: number;
    bridgeCue?:EllisCue;
    flightDemand?:Demand;
    asteroid: Asteroid;
    mothership: Ship;
    units: number;
    paused: boolean;
    mouse: number[];
    inputMode: string;
    showMouseStick: boolean;
    stickRange: number;
    speakerId: string | null;
    weapon: Weapon;
};
export type Frame = {
    t: number;
    cap: number;
    started: number;
    actualElapsed: number;
    elapsed: number;
};
export type Measurements = {
    frames: number[];
    cpu: number[];
    worst: number;
};
export type Pacer = {
    next: number | null;
};
export type Mapping = Partial<Record<'secondary'|'countermeasure'|'nextMissileBank',number>> & Record<'pitch' | 'yaw' | 'roll' | 'throttle' | 'fire' | 'boost' | 'bank' | 'lock' | 'pause' | 'up' | 'down' | 'deadzone' | 'throttleRate' | 'fireAxis' | 'fireThreshold', number> & Record<'pitchInvert' | 'yawInvert' | 'rollInvert' | 'throttleInvert' | 'throttleRateInvert' | 'fireAxisInvert', boolean>;
export type PadDemand = {
    secondary?:boolean;countermeasure?:boolean;nextMissileBank?:boolean;
    side: number;
    vertical: number;
    pitch: number;
    yaw: number;
    roll: number;
    throttle: number | null;
    throttleRate: number;
    fire: boolean;
    boost: boolean;
    bank: boolean;
    lock: boolean;
    pause: boolean;
};
export type ControlActions = {
    directMouseLook?:boolean;
    spaceFires?:boolean;
    keepFlyingOnBlur?:()=>boolean;
    restart?:()=>void;
    pause: () => void;
    resume: () => void;
    captureFailure: (error?: unknown) => void;
    isPaused: () => boolean;
    isDead: () => boolean;
    nextWeapon: () => void;
    nextTarget: () => void;
    toggleTargetLock: () => void;
    nextRadarRange: () => void;
    selectProfile: (index: number) => void;
    toggleDiagnostics: () => void;
    togglePerformance: () => void;
};
export type ControlEnvironment = {
    document: Document;
    window: Window;
    navigator: Navigator;
};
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
export type RadarContact = {
    point: Vector;
    color: string;
    selected?: boolean;
    speaking?: boolean;
    assigned?: boolean;
    landmark?: boolean;
};
export type Voice = Record<'pitch' | 'resonance' | 'formant1' | 'formant2' | 'formant3' | 'brightness' | 'nasality' | 'creak' | 'clipping' | 'contour' | 'roughness' | 'tremor' | 'breath' | 'speed' | 'pauseScale' | 'enunciation' | 'variation' | 'volume' | 'seed', number> & {
    compactWords: boolean;
    emotion: string;
};
export type Cue = {
    kind: 'pause';
    start: number;
    duration: number;
    from: number;
    to: number;
};
export type Syllable = Omit<Cue, 'kind'> & {
    kind: 'syllable';
    vowel: string;
    vowelEnd: string;
    closed: boolean;
    pitch: number;
    sourceFrom: number;
    sourceTo: number;
    attack: boolean;
    pitchCurve?: Vector;
};
export type SpeechPlan = {
    text: string;
    voice: Voice;
    events: (Cue | Syllable)[];
    duration: number;
};
export type RadioNoise = {
    edgeScale: number; sampleRate: number; speechSamples: number; lead: number; duration: number; effects: number;
    openLatch: RadioLatch; closeLatch: RadioLatch;
    bursts: {start: number; end: number; gain: number}[];
};
export type RadioLatch = {delay: number; duration: number; frequency: number; steps: {until: number; gain: number}[]};
export type TransmissionOptions = {
    mode?: string;
    speechDuration?: number;
    volume?: number;
    effects?: number;
    seed?: number;
    staticBursts?: boolean;
    noise?: RadioNoise;
    edgeScale?: number;
};
export type Speaker = Partial<Craft> & {
    id: string;
    team?: string;
    mode: string;
};
export type Identity = {
    id?: string;
    callsign?: string;
    index?: number;
};
export type Emotion = {
    current: string;
    intensity: number;
    stress: number;
    recoverAfter: number;
    modifier: {
        current: string;
        intensity: number;
        until: number;
    } | null;
    announced?: string | null;
};
export type Feeling = Pick<Emotion, 'current' | 'intensity'> & {
    stress?: number;
};
export type Contact = {
    distance: number;
    range: number;
    bearing: string;
    direction: string;
    height: string;
    vertical: boolean;
    sector: string;
};
export type LineData = Record<string, string | number | boolean | undefined>;
export type Choices = string[] & {
    templateKeys?: string[];
};
export type Candidate = {
    craft: Speaker;
    event: string;
    data?: LineData;
    texts?: Choices;
    expires?: number;
    wave?: number;
    contactId?: string;
};
export type SituationCraft = {
    inContact: boolean;
    passHit: boolean;
    firedPass: boolean;
    hp: number;
    pursued: boolean;
    fire: boolean;
    targetId: string | null;
    targetHp: number | null;
    mode: string;
    closing: number;
};
export type CommsState = {
    wait: number;
    serial: number;
    last: string;
    recentLines: {
        text: string;
        key: string;
    }[];
    danger: boolean;
    quiet: number;
    time: number;
    modes: Record<string, string>;
    activity: Record<string, {
        fire: boolean;
        targetId: string | null;
    }>;
    spoken: Record<string, number>;
    quietGap: number;
    lastCraft: string | null;
    recentActivities: string[];
    activitySpoken: Record<string, number>;
    conversation: {
        caller: string;
        threat: string;
        expires: number;
    } | null;
    situation: {
        wave: number;
        craft: Record<string, SituationCraft>;
        allies: number;
        enemies: number;
        playerKills: number;
    } | null;
    radioSerial: number;
    facts: Candidate[];
    contactReports: Record<string, {
        time: number;
        sector: string;
        range: number;
    }>;
    emotions: Record<string, Emotion>;
    emotionWave: number | null;
    acknowledgment: { caller: string; responder: string; kind: string; expires: number; wave: number } | null;
    emotionalConversation: {
        caller: string;
        emotion: string;
        expires: number;
    } | null;
};
export type Line = {
    interrupt?:boolean;
    runwayPortraitIndex?: number;
    civilianPortraitIndex?: number;
    portraitIndex?: number;
    text: string;
    speaker: string;
    voice: string;
    hostile: boolean;
    seed: number;
    craftId?: string;
    mode?: string;
    event?: string;
    replyTo?: string;
    voiceSettings: Partial<Voice> & {
        seed: number;
    };
    radioSeed: number;
    emotion?: Feeling;
};
export type CommsDisplayOptions = {breakup?: number; palette?: string; scanlines?: number; reduced?: boolean};
export type EllisDraw={lensTransit?:HullTransit;projected?:boolean;lensRadius?:number;lensCenter?:number[];region?:number;material:import('../src/three-types').Material;object:import('../src/three-types').Object3D;uniforms:Record<string,{value:import('../src/three-types').UniformValue}>};
export type YoYoFrame={view:Pose;points:{point:number[];region:number}[];expected:number[][];distance:number;observerL:number;halfSize:number};
export type EllisRenderPass={setLinks:(links:WormholeLink[],time:number)=>void;setShipStretching:(enabled:boolean)=>void;invalidate:()=>void;render:(scene:import('../src/three-types').Scene,camera:import('../src/three-types').Object3D,draws:EllisDraw[],pose:Pose,focal:number,far:number,width:number,height:number,revision?:string|null)=>{objectPaths:number;objectPatches:number;objectError:number;objectBad:number;compositionPasses:number;historyValid:number;extraPasses:number;captures:number;cpuMs:number};dispose:()=>void};
export type ExperimentModules = {
    wormholes:{advanceRay:(links:WormholeLink[],start:number[],direction:number[],distance:number,space:number,time:number,units:number)=>{point:number[];region:number;direction:number[];segments:{start:number[];end:number[];region:number;direction:number[]}[]};ballisticPath:(links:WormholeLink[],start:number[],target:number[],space:number,destination:number,time:number,units:number)=>{direction:number[];distance:number}|null;linkPortal:(combat:Combat,portal:ConvoyPortal,id:string,destination:number,sky:string,units:number)=>WormholeLink;travel:(links:WormholeLink[],before:number[],pose:Pose,time:number,units:number)=>boolean;skyView:(links:WormholeLink[],space:number,time:number,units:number)=>PortalSkyView|null;occluded:(eye:number[],point:number[],mouths:{position:number[];radius:number}[])=>boolean;separate:(position:number[],axis:number[],radius:number,others:{position:number[];radius:number}[],clearance:number)=>number[];phase:(time:number,life?:WormholeLife)=>{amount:number;visible:boolean;traversable:boolean;state:string};request:(life:WormholeLife,open:boolean,time:number)=>void;clear:(placement:RenderPlacement)=>RenderPlacement;define:(link:WormholeLink)=>WormholeLink;cross:(link:WormholeLink,before:number[],after:number[],space:number)=>{region:number;eye:number[];normal:number[];sky:string}|null;transport:(v:number[],normal:number[])=>number[];own:(batches:Batch[],placement:RenderPlacement)=>Batch[];resolve:(batch:Batch)=>RenderPlacement;bindRig:(rig:AegisFlightRig,placement:RenderPlacement)=>AegisFlightRig;mouth:(placement:RenderPlacement,position:number[],normal:number[],radius:number,mode:'aperture'|'front'|'back')=>RenderPlacement};
    multiplayerFlight:{mount:(session:ReturnType<ExperimentModules['flightSession']['create']>,loadout:()=>{profile:number;weapon:number;model:string},actions?:import('./multiplayer-client').FlightActions)=>{isGuest:()=>boolean;aiActive:()=>boolean;pilotDemand:(manual:Demand,elapsed:number)=>Demand;update:(demand:Demand,paused:boolean)=>void}};
    gpuDiagnostics:{mark:(stage:string)=>void;snapshot:()=>string};
    ellisRenderer:{create:(three:import('../src/three-types').Three,renderer:import('../src/three-types').Renderer,registered?:boolean)=>EllisRenderPass;faces:{right:number[];up:number[];back:number[]}[]};
    convoyAmbush:{start:(combat:Combat)=>void;step:(combat:Combat,dt:number)=>void;navigation:(combat:Combat)=>{route:Vector;cruise:Vector}|null;radio:(combat:Combat)=>{key:string;text:string;wing?:boolean;civilian?:boolean;priority?:boolean}|null};
    convoyBattle:{assignmentTargets:(combat:Combat)=>Craft[];stepEvacuationWing:(combat:Combat,craft:Craft,dt:number)=>boolean;capitals:()=>EvacuationCapital[];startEvacuation:(combat:Combat)=>void;updateEvacuation:(combat:Combat,dt:number)=>void;start:(combat:Combat)=>void;update:(combat:Combat)=>void;dispatch:(combat:Combat)=>void;tasks:(combat:Combat)=>ConvoyBattleOrder[]};
    convoyMission:{openReinforcementPortal:(combat:Combat)=>boolean;arrivalFleet:()=>ConvoyReceptionShip[];stepRaider:(combat:Combat,craft:Craft,dt:number)=>boolean;packets:ConvoyPacket[];radio:(combat:Combat,dt:number,busy:boolean)=>Line|null;hitModel:(craft:Craft,start:Vector,end:Vector,radius?:number)=>HullHit|null;targets:(combat:Combat)=>Craft[];model:(name:string)=>Model;damage:(combat:Combat,id:string,weapon:Weapon,point:Vector)=>void;installCollision:(meta:ConvoyAsset,bytes:ArrayBuffer)=>void;trace:(combat:Combat,start:Vector,end:Vector,radiusM:number,previousShips?:Vector[],shipIndices?:number[])=>ConvoyHit|null;collide:(combat:Combat,previousCraft:Vector[],previousShips:Vector[],dt:number)=>boolean;WING_SIZE:number;start:(combat:Combat,player:FlightState,battlefield?:boolean)=>void;step:(combat:Combat,dt:number)=>void;stepWing:(craft:Craft,player:FlightState,index:number,dt:number,combat?:Combat)=>void};
    convoyScenery:{createArrivalFleet:()=>AegisFlightRig;arrivalPreparationMs:number;effects:(combat:Combat,view:Pose)=>Batch[];preview:(name:string,id?:string)=>Batch[];visible:boolean;ready:Promise<boolean>;texture:HTMLImageElement|undefined;install:(meta:ConvoyAsset,bytes:ArrayBuffer,image?:HTMLImageElement)=>void;geometry:(combat:Combat)=>Batch[]};
    evacuationMission:{start:(combat:Combat,player:FlightState)=>void;step:(combat:Combat,dt:number,busy:boolean)=>Line|null};
    evacuationScenery:{effects:(combat:Combat,view:Pose)=>Batch[];geometry:(combat:Combat)=>Batch[];status:()=>string;visible:boolean};
    gasGiantWeather:typeof import('./gas-giant-weather');
    roadsideLayout:{describe:(asteroid:Asteroid,definition:MissionScenery,surfaceFrame:(asteroid:Asteroid,direction:[number,number,number])=>{point:number[]})=>{scale:number;deckHeight:number;ground:(x:number,y:number)=>{point:number[];normal:number[]};launchOrigin:(building:NonNullable<MissionScenery['placements']>[number])=>number[]}};
    flightScenery:{build:(asteroid:import('../src/types').Asteroid,definition:MissionScenery,catalog:RoadsideCatalog,data:Float32Array)=>Batch[];create:(definition:MissionScenery)=>{render:(asteroid:import('../src/types').Asteroid)=>Batch[];status:()=>string}};
    ellisFeedback:{describe:(pose:Pose)=>{region:number;distance:number;gap:number;proximity:number};create:()=>{reset:()=>void;update:(pose:Pose,dt:number,active:boolean,enabled:boolean)=>EllisCue}};
    ellisStudy:{yoYoAt:(distance:number,observerL:number,halfSize?:number)=>YoYoFrame;yoYo:(time:number,name:string)=>YoYoFrame;camera:(name:string,time?:number)=>Pose;sample:(time:number,scenario:string)=>{pose:Pose;velocity:number[]}[]};
    thinShellOptics:ExperimentModules['ellisOptics'] & {continuation:ExperimentModules['ellisOptics']['primary']};
    ellisOptics:{ray:(eye:number[],direction:number[],region:number)=>OpticalRay;advanceRay:(ray:OpticalRay,distance:number)=>{start:number[];end:number[];region:number;direction:number[]}[];primary:(eye:number[],target:number[],region:number,destination:number)=>{direction:number[];sourceDirection:number[];length:number;impact:number;direct:boolean;turning:boolean}|null;lookup:(b:number,u:number)=>number;table:()=>Uint8Array;integral:(b:number,u:number,steps?:number)=>number;shader:string;latticeShader:string;motionShader:string;motionTable:()=>Uint8Array;size:number};
    flightMissions:{resolve:(id?:string|boolean)=>FlightMission;current:()=>FlightMission;define:(id:string,overrides:MissionOverrides,parent?:string)=>FlightMission;address:(text:string,index:number,hostile:boolean,mission:FlightMission)=>string};
    commsDisplay: {create: (target: HTMLCanvasElement) => {draw: (source: CanvasImageSource, noise: RadioNoise | null, elapsed: number, speechDuration: number, options?: CommsDisplayOptions) => number}};
    flightPortraits: {
        mount: (panel: HTMLElement) => {
            show: (line: Line) => void;
            play: (plan: SpeechPlan, context: AudioContext, time: number, speechOffset: number, noise?: RadioNoise) => void;
            finish: () => void;
            decay: (progress: number) => void;
            stop: () => void;
            clear: () => void;
            update: (live?: Feeling, force?: boolean) => void;
        };
        slot: (line: Line) => number;
        expression: (feeling?: Feeling) => string;
    };
    flightStudy:{plan:(config:StudyConfig)=>StudyCase[];analyze:(rows:StudyRow[])=>{
        total:number;wins:number;losses:number;timeouts:number;medianKill:number|null;flagged:StudyRow[];
        groups:{separations:number;progressEscapes:number;style:OpponentStyle;meanRange:number;attackFraction:number;extendFraction:number;rearThreatFraction:number;opportunityFraction:number;label:string;pilot:string;skill:number;weapons:string;unshielded:boolean;n:number;wins:number;losses:number;timeouts:number;medianKill:number|null;observedMean:number;longestDry:number}[];
        shieldPairs:number;pairsCensored:number;observedShieldDelta:number|null;
    };watchUrl:(options:DuelOptions)=>string};
    flightWatch:{battleOverview:(rig:AegisFlightRig)=>Pose;tactical:()=> (view:FlightView,held:boolean,dt:number)=>void;cinema:(rig:AegisFlightRig)=>{reset:()=>void;advance:(elapsed:number)=>void;next:()=>void;camera:(view:Snapshot)=>Pose;label:()=>string};create:(scenery:Pick<ReturnType<ExperimentModules['flightSession']['create']>, 'snapshot' | 'advanceScenery'>, options:DuelOptions)=>{
        advance:(elapsed:number,speed:number)=>DuelSummary;
        snapshot:(chase:boolean)=>Snapshot;
        summary:()=>DuelSummary;replay:DuelReplay;
    }};
    flightDuel: {create:(options?:DuelOptions)=>Duel;run:(options?:DuelOptions)=>Duel;replay:(record:DuelReplay)=>Duel;readWatchSearch:(search:string)=>Required<DuelOptions>|null;styles:OpponentStyle[];starts:string[];dt:number};
    flightAI: {
        version: string;
        flavors: Record<'novice'|'practiced'|'expert', {reaction:number;sample:number;noise:number;gain:number;damping:number;lead:number}>;
        create: (category:'perfect'|'human', flavor?:'novice'|'practiced'|'expert', seed?:number) => {
            category:'perfect'|'human'; flavor:string; version:string; observation:string;
            step:(time:number, own:FlightState, target:Pick<FlightState,'eye'|'velocity'>, profile:Profile, weapon:Weapon)=>PilotInput;
        };
        validate:(input:PilotInput)=>PilotInput;
        solution:(own:FlightState, position:Vector, velocity:Vector, weapon:Weapon)=>{point:Vector;range:number;dot:number;time:number;valid:boolean};
        copy:(state:FlightState)=>FlightState;
    };
    flightDialogue: Pick<ExperimentModules['flightComms'], 'compose' | 'numberWords' | 'contactData' | 'pickLine' | 'voiceOptions' | 'pilotVoice'> & {
        ohioAddress:(text:string,index:number,hostile?:boolean)=>string;
        lines: Record<string, string[]>;
        calls: Record<string, string[]>;
        emotionalLines: Record<string, string[]>;
        emotionalReplies: Record<string, string[]>;
        acknowledgments: Record<string, string[]>;
        emotionStrength: Record<string, number>;
        pilotCast: number[][];
        templates: Record<string, string[]>;
    };
    flightRadio: {
        mount: ExperimentModules['flightComms']['mount'];
    };
    experimentDom: (document: Document) => ElementsGetter;
    arcade: {
        profiles: Profile[];
        mechaProfile: Profile;
        create: (radius: number) => FlightState;
        createSortie: (radius: number, profile: Profile, missionId?:string) => FlightState;
        step: (state: FlightState, profile: Profile, input: FlightInput, dt: number) => FlightState;
        contact: (state: FlightState, point: Vector, radius: number) => boolean;
    };
    flightMechaHull:{createHull:(asset:AegisFlightAsset)=>{query:MechaHullEnvironment['query'];capture:NonNullable<MechaHullEnvironment['capture']>};world:(frame:MechaHullFrame,point:Vector)=>Vector;local:(frame:MechaHullFrame,point:Vector)=>Vector;attach:(state:FlightState,surface:MechaHullSurface,frame:MechaHullFrame,height:number)=>void;tryAttach:(state:FlightState,environment:MechaHullEnvironment,height:number)=>boolean;launch:(state:FlightState)=>void;hop:(state:FlightState)=>void;step:(state:FlightState,controls:Demand,dt:number,environment:MechaHullEnvironment)=>void};
    flightGuns: {
        setVisualOptions:(value:GunVisualOptions)=>void;
        muzzlePulse:(guns:Guns)=>{age:number;heat:number};
        getVisualOptions:()=>GunVisualOptions;
        visualFrame:(seconds:number)=>void;
        bridgeVector:(vector:Vector,normal:Vector)=>Vector;
        throatContact:(before:Vector,after:Vector,velocity:Vector,side:number,hullRadius:number,crossRadius?:number)=>{eye:Vector;velocity:Vector}|null;
        crossBridge:(before:Vector,after:Vector,side:number)=>{normal:Vector;fraction:number;entry:Vector;exit:Vector;eye:Vector}|null;
        bridgeTravel:(start:Vector,move:Vector,region:number)=>{point:Vector;region:number;normal:Vector|null;segments:{start:Vector;end:Vector;region:number}[]};
        ballisticPath:(origin:Vector,target:Vector,region:number,destination:number,bridge?:ShotSpace)=>{direction:Vector;distance:number}|null;
        lead:(shooter:Pose,target:Pose & {velocity:Vector},weapon:Weapon,bridge?:ShotSpace,launchMeters?:number)=>FiringSolution|null;
        create: () => Guns;
        step: (guns: Guns, pose: Pose, weapon: Weapon, trigger: boolean, dt: number, hitTest?: (start: Vector, end: Vector, bolt: Bolt) => Vector | null, aimPoint?: () => Vector | null, mountCount?: number, anchors?: Vector[], bridge?:ShotSpace) => void;
        intersect: (start: Vector, end: Vector, radius: number, field: (point: Vector) => number) => Vector | null;
        geometry: (guns: Pick<Guns, 'bolts' | 'impacts'>, pose: Pose, optical?:boolean|'thin-shell') => Batch[];
    };
    flightCollision: import('./flight-collision-types').FlightCollisionApi & Pick<ExperimentModules['flightSim'], 'sphereHit'|'hullHit'>;
    training: ExperimentModules['flightSim'];
    flightCombat: Pick<ExperimentModules['flightSim'], 'damageCraft'|'damagePlayer'|'trace'> & {
        shieldContacts:(combat:Combat,dt:number)=>void;
        radioEvent:(combat:Combat,event:Omit<RadioEvent,'serial'|'time'|'wave'>)=>void;
    };
    flightMissionRuntime:{openingPending:(combat:Combat)=>boolean;
        openingCue:(combat:Combat,busy:boolean)=>{index:number;line:FlightMission['opening'][number];craft:Craft}|null;
        scramblePending:(combat:Combat)=>boolean;
        scrambleCue:(combat:Combat,busy:boolean)=>{text:string;speaker:string;index:number}|null|undefined;};
    flightStudies:{mount:(host:FlightStudiesHost)=>{readonly benchmarking:boolean;readonly enabled:boolean;beforeRender:(time:number)=>void;afterRender:()=>void}};
    flightBlockout:Pick<ExperimentModules['flightSim'],'geometry'>;
    flightOpponent:Pick<ExperimentModules['flightSim'],'intercept'|'steer'> & {
        stepMecha:(combat:Combat,craft:Craft,dt:number,sight?:TerrainHit)=>void;
        wingTravel:(craft:Craft,members:Craft[],destination:Vector)=>{goal:Vector;speed:number};
        trackAim:(combat:Combat,craft:Craft,target:FlightState)=>{point:Vector;time:number};
        decide:(combat:Combat,craft:Craft,target:FlightState)=>void;
        progressFreeSpace:(combat:Combat,craft:Craft,target:FlightState,dt:number)=>void;
        forget:(craft:Craft)=>void;
        trackFor:(craft:Craft)=>{target:FlightState;region:number;at:number;position:Vector;velocity:Vector}|undefined;
    };
    flightSim: {
        rebaseGeometry:(combat:Combat)=>void;
        setCollisionMode: (combat: Combat, mode: 'legacy'|'grid'|'tree'|'grid-events'|'tree-events') => void;
        collisionBatch: <T>(combat: Combat, work: () => T) => T;
        collisionChanged: (combat: Combat, craft?: Craft) => void;
        collisionStats: (combat: Combat) => {mode:string;queued:number;syncs:number;moves:number;queries:number;reuses:number;popped:number;wakes:number};
        stepControlled: (combat: Combat, controls: Demand, weapon: Weapon, dt: number, radius: number, terrainHit?: TerrainHit, afterCombat?: () => void, afterMovement?:()=>void, sightHit?:TerrainHit) => {playerDamaged: boolean; fired: boolean; impact: boolean};
        stepInput: (craft: Craft, controls: Demand, dt: number) => void;
        damageCraft: (combat: Combat, craft: Craft, weapon: Weapon, shooter?: Craft | string | null) => void;
        createCraft: (id: string, pose: FlightState, team: string) => Craft;
        participants: (combat: Combat) => Craft[];
        gunAnchors: (craft: Craft) => Vector[] | undefined;
        configureHulls: (combat: Combat, ally: string, enemy: string) => void;
        bindPlayer: (combat: Combat, pose: FlightState) => Craft;
        hullHit: (craft: Craft, start: Vector, end: Vector, boltRadius?: number) => Hit | null;
        firingSolution:(combat:Combat,shooter:Craft,target:Craft,weapon:Weapon)=>FiringSolution|null;
        convergencePoint: (combat: Combat, shooter: Craft, weapon: Weapon, terrainHit?: TerrainHit) => Vector | null;
        defaultWeapon:(profile:Profile)=>number;
        configure:(combat:Combat,profile:Profile,unshielded?:boolean)=>void;
        equip:(craft:Craft,profile:Profile,weaponIndex:number,unshielded?:boolean)=>void;
        callsign: (craft?: Identity | null) => string;
        create: (mode: string) => Combat;
        alive: (combat: Pick<Combat, 'enemies'>) => Craft[];
        spawn: (combat: Combat, player: FlightState, radius: number) => void;
        stepWrecks: (combat: Combat, dt: number, terrainHit?: TerrainHit) => void;
        steer: (pose: Pose, goal: Vector) => FlightInput;
        intercept: (origin: Vector, position: Vector, velocity: Vector, speed: number) => {
            point: Vector;
            time: number;
        };
        sphereHit: (start: Vector, end: Vector, center: Vector, radius: number) => Hit | null;
        damageEnemy: (combat: Combat, craft: Craft, weapon: Weapon, shooter?: Craft | string | null) => void;
        damagePlayer: (combat: Combat, weapon: Weapon) => void;
        trace: (combat: Combat, start: Vector, end: Vector, bolt: Bolt, team: Craft | string, terrainHit: TerrainHit | undefined, player: FlightState, scorchInterval?:number, onDamage?:() => void) => Vector | null;
        step: (combat: Combat, player: FlightState, dt: number, radius: number, terrainHit?: TerrainHit, afterMovement?:()=>void, sightHit?:TerrainHit) => void;
        cycle: (combat: Combat) => void;
        acquireTarget: (combat: Combat, state: FlightState) => void;
        toggleTargetLock: (combat: Combat) => void;
        geometry: (combat: {
            enemies: (ArtCraft & {
                hp: number;
            })[];
        }) => Batch[];
        allGuns: (combat: Combat, playerGuns: Guns) => Pick<Guns, 'bolts' | 'impacts'>;
    };
    shipCatalog: Pick<ExperimentModules['shipPackModels'],'find'|'mixedModel'|'craftModel'|'gunAnchors'|'engineAnchors'>;
    shipHulls: Pick<ExperimentModules['shipPackModels'],'hullRadius'|'hullHit'|'addScorch'>;
    shipAssets: Pick<ExperimentModules['shipPackModels'],'loadTextures'|'textureSources'|'populate'> & {wreckTexture:(image:HTMLImageElement|undefined)=>HTMLImageElement|undefined};
    shipRender: Pick<ExperimentModules['shipPackModels'],'geometry'|'detailedGeometry'|'fleetGeometry'|'sourceGeometry'|'sourceDraw'|'sourceFleetGeometry'|'engineGeometry'|'scorchGeometry'|'sourceScorchGeometry'|'paintColor'> & {freighterBatches:(variant:ConvoyAsset['variants'][string],bytes:ArrayBuffer,units:number,image?:HTMLImageElement)=>Batch[]};
    shipPackModels: {
        find: (id: string) => {
            pack: Pack;
            model: Model;
        } | null;
        geometry: (model: Pick<Model, 'vertices'>, poses: Pose[], units: number) => Batch[];
        detailedGeometry: (model: Model, poses: Pose[], units: number) => Batch[];
        mixedModel: (index: number, wave: number) => Model | null;
        fleetGeometry: (craft: ArtCraft[], selection: string, wave: number, units: number) => Batch[];
        sourceDraw: (model: Model, pose: Pose, units: number, texture?: HTMLImageElement, paint?: Vector) => Batch;
        sourceGeometry: (model: Model, poses: Pose[], units: number, texture?: HTMLImageElement, paint?: Vector) => Batch;
        sourceFleetGeometry: (craft: ArtCraft[], selection: string, wave: number, units: number, images: Images, paint?: Vector, transforms?: boolean) => Batch[];
        loadTextures: (ids?:string[]) => Promise<Images>;
        textureSources: (images: Images) => HTMLImageElement[];
        gunAnchors: (model: Model) => Vector[];
        engineAnchors: (model: Model) => number[][];
        engineGeometry: (craft: ArtCraft[], selection: string, wave: number, units: number, view: Pose, time: number, mounts?: number[][]) => Batch;
        craftModel: (craft: ArtCraft, selection: string, wave: number) => Model;
        hullRadius: (model: Model) => number;
        hullHit: (model: Model, pose: Pose, start: Vector, end: Vector, units: number, boltRadius?: number) => HullHit | null;
        addScorch: (craft: ArtCraft, hit: HullHit) => void;
        scorchGeometry: (craft: ArtCraft[], selection: string, wave: number, units: number) => Batch[];
        sourceScorchGeometry: (craft: ArtCraft[], selection: string, wave: number, units: number) => Batch[];
        populate: (select: HTMLSelectElement, blockout?: boolean) => void;
        paintColor: (hex: string) => Vector | undefined;
    };
    flightVr: import('./flight-vr-types').API;
    flightInput: {
        deadzone: (value: number, zone: number) => number;
        moveStick: (position: number[], dx: number, dy: number, range: number, sensitivity: number) => number[];
        stickDemand: (position: number[], zone: number, exponent?: number) => number[];
        defaults: (standard: boolean, deviceId?: string) => Mapping;
        read: (pad: Gamepad, map: Mapping) => PadDemand;
    };
    flightPerformance: {
        gpuTimer:(canvas:HTMLCanvasElement|null)=>{renderer:string;available:boolean;begin:(receive:(ms:number)=>void)=>()=>void;poll:()=>void;pending:()=>number;valid:()=>boolean;dispose:()=>void};
        pacer: () => Pacer;
        due: (clock: Pacer, now: number, fps: number) => boolean;
        create: () => Measurements;
        record: (stats: Measurements, interval: number, cpu: number) => void;
        summary: (stats: Measurements) => {
            fps: number;
            frame: number;
            p95: number;
            worst: number;
            cpu: number;
        };
    };
    planetImpact: {
        times:number[];
        sample:(seconds:number)=>{from:number;to:number;alpha:number};
        create:()=>Promise<{canvas:HTMLCanvasElement;draw:(seconds:number,enabled?:boolean)=>boolean}>;
    };
    flightPrediction:{predictPath:ExperimentModules['flightHud']['predictFlightPath']};
    skyLighting:{load:()=>Promise<Record<string,import('../src/types').SkyEnvironmentLighting>>};
    impactCues:{stages:ExperimentModules['flightSkybox']['impactStages'];create:ExperimentModules['flightSkybox']['createImpactCues']};
    skySystem:{describe:(sky:FlightMission['sky'])=>{system:JadeSystem|undefined;jadeRotate:(v:number[])=>number[];jadeObserver:number[];
        jadeMoons:(JadeSystem['moons'][number]&{rangeKm:number;direction:number[];radius:number})[];moonData:Float32Array;moonRanges:Float32Array;
        planetRange:number;planetRadius:number;planetDirection:number[];jadePlanetData:Float32Array;gasScale:number;}};
    flightSkybox: {
        impactStages:{id:string;label:string}[];
        createImpactCues:()=>{snapshot:()=>ImpactCueSnapshot;trigger:(stage:string|number,seconds?:number)=>boolean;reset:()=>void;update:(elapsed:number,ready:boolean)=>ImpactCueSnapshot};
        options: string[];
        featureFrame: (feature:{asset:string;yaw:number;pitch:number;roll:number;widthDeg:number;gain:number},aspect:number) => Float32Array;
        stars: () => Float32Array;
        project: (direction: Vector, pose: Pose, aspect: number) => {
            x: number;
            y: number;
        } | null;
        create: (host: HTMLElement, config?:{style?:number;fov?:number;cueControls?:boolean;sources?:import('../src/types').SkyCameraSource[];optics?:boolean;preserveDrawingBuffer?:boolean;styleControls?:boolean;metersPerUnit?:number;context?:WebGL2RenderingContext}) => {
            ready:Promise<boolean>;
            getStyle:()=>number;
            getFrameState:()=>SkyFrameState;
            setFrameState:(state:SkyFrameState)=>void;
            renderEye:(pose:Pose,eye:import('./flight-vr-types').SkyEye,empty:boolean,elapsed?:number,motionOpacity?:number,arrival?:PortalSkyView|null)=>void;
            setFov:(degrees:number)=>void;
            cueImpact:(stage:string|number,seconds?:number)=>boolean;
            resetImpact:()=>void;
            getImpactState:()=>ImpactCueSnapshot;
            setEnvironment:(lighting:import('../src/types').SkyEnvironmentLighting|null)=>void;
            setCameraSources:(sources:import('../src/types').SkyCameraSource[]|null)=>void;
            setOccluders:(occluders:import('../src/types').SkyOccluder[])=>void;
            setOpticsEnabled:(enabled:boolean)=>void;
            setPlanetImage: (source:HTMLCanvasElement|HTMLImageElement) => void;
            setImpactTime: (seconds:number) => void;
            setStyle: (style:number) => void;
            setExposure: (exposure:number) => void;
            getLighting: () => import('../src/types').SkyEnvironmentLighting | null;
            setLightingEnabled: (enabled:boolean) => void;
            getRenderStats: () => RenderStats['sky'];
            render: (pose: Pose, renderScale: number, empty: boolean, elapsed?:number, motionOpacity?:number, arrival?:PortalSkyView|null) => void;
        };
    };
    flightRadar: {
        project: (state: Pose, point: Vector, units: number, range: number) => {
            x: number;
            y: number;
            altitude: number;
            distance: number;
        } | null;
        speakerHalo: (ctx: import('./gpu-ui-types').PaintContext, x: number, y: number, radius: number) => void;
        taskBracket: (ctx: import('./gpu-ui-types').PaintContext, x: number, y: number, radius: number) => void;
        draw: (ctx: import('./gpu-ui-types').PaintContext, state: Pose, contacts: RadarContact[], units: number, range: number, w: number, h: number, paused: boolean, missionId?:string|boolean, compact?:boolean) => void;
    };
    flightControls: {
        mount: (host: HTMLElement, actions: ControlActions, environment?: ControlEnvironment) => {
            haptics: (dt: number, feedback: {boost?: boolean; hit?: boolean; shieldBreak?: boolean; fire?: boolean; contact?: boolean; throat?:number; transit?:boolean}) => void;
            takeLookDelta:()=>number[]|undefined;
            sample: (currentThrottle?: number) => Demand;
            view: () => {
                mouse: number[];
                inputMode: string;
                tactical: boolean;
                uncapturedMouse: boolean;
                showMouseStick: boolean;
                stickRange: number;
            };
            clear: () => void;
            resetButtons: () => void;
            capture: () => void;
            startUncaptured: () => void;
            release: () => void;
        };
    };
    flightHyperbolic:import('./flight-hyperbolic-types').HyperbolicGeometry;
    hyperbolicFlyby:{sample:(seconds:number,radius?:number)=>FlightState;traffic:(seconds:number,camera:Pose)=>FlightState[];mount:(host:HTMLElement)=>Promise<void>};
    flightSession: {
        rotateVector: (vector: number[], angle: number) => number[];
        create: (environment: SessionEnvironment) => {
            prepareMultiplayer:(guest:boolean)=>void;
            setRemotePilot:(pilot:import('./multiplayer-model').RemotePilot|null)=>void;
            prepareCinematicObserver:()=>void;
            prepareAegisStudy:()=>void;
            snapshot: () => Snapshot;
            reset: (config: {
                mode: string;
                enabled: boolean;
                profile: Profile;
            }) => Snapshot;
            setCombat: (mode: string, enabled: boolean) => Snapshot;
            respawn:(pose:FlightState)=>Snapshot;
            setCurvature:(radius:number)=>void;
            setAsteroidDiameter: (meters: number) => boolean;
            setStartPosition: (eye: number[]) => void;
            setOpponentStyle: (style: OpponentStyle) => void;
            configureHulls: (ally: string, enemy: string) => void;
            acquireTarget: () => void;
            toggleTargetLock: () => void;
            nextTarget: () => void;
            advanceScenery: (elapsed: number) => void;
            advance: (elapsed: number, controls: Demand, config: {
                profile: Profile;
                weapon: Weapon;
            }) => Snapshot;
            setWorld: (world: World) => void;
        };
    };
    miningStudyCrew?: {
        poses: Record<'standing' | 'servicing', {vertices: number[]; color: [number,number,number]}[]> | null;
        error: string | null;
    };
    aegisShieldEnvelope:ShieldEnvelope;
    shieldPixelDiff:{compare:(a:Uint8ClampedArray,b:Uint8ClampedArray,repeatsA:Uint8ClampedArray[],repeatsB:Uint8ClampedArray[])=>{noise:number;changed:number;visibleChanges:number;strong:number;max:number;mean:number;heat:Uint8ClampedArray}};
    capitalShieldPass:{create:(three:import('../src/three-types').Three,renderer:import('../src/three-types').Renderer,sky:HTMLCanvasElement)=>{supported:boolean;render:(scene:import('../src/three-types').Scene,camera:import('../src/three-types').Object3D,frame:CapitalShieldFrame,width:number,height:number)=>{draws:number;triangles:number};dispose:()=>void}};
    combatShields:{fighter:(craft:Craft,hits:{normal:number[];time:number}[],now:number,radius:number)=>Batch[];anchor:(envelope:ShieldEnvelope,point:number[])=>number;capital:(envelope:ShieldEnvelope,hits:{anchor:number;time:number;heavy:boolean}[],now:number,origin:number[],heading:number,region:number)=>Batch[]};
    flightShields:{preview:(yaw:number,pitch:number,seconds:number)=>number[];tracker:()=>{collect:(view:FlightView,art:Appearance,aspect:number,own?:boolean,mode?:string)=>ShieldDisc[];effects:()=>Batch[];reset:()=>void};create:(three:import('../src/three-types').Three,renderer:import('../src/three-types').Renderer,sky:HTMLCanvasElement)=>{render:(scene:import('../src/three-types').Scene,camera:import('../src/three-types').Object3D,discs:ShieldDisc[],width:number,height:number,existing?:boolean)=>number;dispose:()=>void}};
    flightPresentation: {
        ohioSignGeometry: (radius:number, texture:HTMLImageElement, surfaceHeight?:number) => Batch[];
        tetherSpin: (lengthKm: number, mode: string) => {tipSpeed: number; angularSpeed: number; periodSeconds: number; tipG: number};
        tetherGeometry: (lengthKm: number) => Batch[];
        model: (craft: ArtCraft, wave: number, appearance: Pick<Appearance, 'allyArt' | 'enemyArt'>) => Model;
        mount: (host: HTMLElement, getWorld: () => World, setWorld: (world: World) => void, environment?: {
            document: Document;
            emptySky?:boolean;
        }) => {
            ready: Promise<boolean>;
            appearance: () => Appearance;
            pose: (state: Pose) => void;
            setAnimationLoop:(callback:(time:number)=>void)=>void;
            vrOverlay:(hitFlash?:number)=>void;
            render: (view: FlightView, appearance: Appearance, comparison: Comparison, elapsed: number, gpuTimer?:()=>()=>void) => void;
            renderStats: () => RenderStats;
            setPlayerArt:(art:{exterior:(view:FlightView)=>Batch[];interior:(view:FlightView)=>Batch[]})=>void;
            setShieldOptics:(degrees:number|null,glow:boolean)=>void;
            setShieldPreview:(waves:number[]|null)=>void;
            injectShieldHit:()=>void;
            shieldSummary:()=>{visible:number;waves:number;visibleWave:boolean};
            completeFrame:()=>void;
            setShields:(enabled:boolean)=>void;
            setCapital: (rig:AegisFlightRig|null)=>void;
            setCalibration:(batches:Batch[])=>void;
            setShipStretching:(enabled:boolean)=>void;
        };
    };
    flightDiagnostics: {
        mount: (environment?: {
            document: Document;
            performance: Pick<Performance, 'now'>;
        }) => {
            beginFrame: (t: number, paused: boolean, immersive?:boolean) => Frame | null;
            endFrame: (frame: Frame, paused: boolean, comparison: Comparison, readStats: () => RenderStats) => void;
            settings: () => Comparison;
            reset: () => void;
            resetSimulationClock: () => void;
            toggleDiagnostics: () => void;
            togglePerformance: () => void;
        };
    };
    flightTargetCamera: {
        radius: (model: Model) => number;
        mount: (host: HTMLElement) => {
            update: (target: Craft, selection: string, wave: number, units: number, images: Images, paint: Vector | undefined, view: Pose, time: number) => boolean;
        };
    };
    flightHud: {
        paintManeuver:(ctx:import('./gpu-ui-types').PaintContext,x:number,y:number,view:HudView)=>void;
        flightGridPoints:(camera:Pose,units:number,w:number,h:number)=>number[][];
        paintFlightGrid:(ctx:import('./gpu-ui-types').PaintContext,w:number,h:number,camera:Pose,units:number,opacity:number)=>void;
        updateFlightGuide:(batches:FlightGuideBatch[],path:FlightPathSample[]|null,time:number,width:number,phase:number,style:string,range?:number)=>FlightGuideBatch[];
        guideStrength:(batch:FlightGuideBatch,time:number)=>number;
        predictFlightPath:(craft:Craft,demand:Demand,horizon:number)=>FlightPathSample[];
        paintFlightLanes:(ctx:import('./gpu-ui-types').PaintContext,w:number,h:number,camera:Pose,units:number,path:FlightPathSample[],width:number,opacity:number,phase?:number,outerFour?:boolean)=>void;
        paintFlightBrackets:(ctx:import('./gpu-ui-types').PaintContext,w:number,h:number,camera:Pose,units:number,path:FlightPathSample[],width:number,opacity:number,phase?:number)=>void;
        paintThroatGuide:(ctx:import('./gpu-ui-types').PaintContext,w:number,h:number,pose:Pose,cue:EllisCue)=>void;
        paintTargetBearing: (ctx: import('./gpu-ui-types').PaintContext, w: number, h: number, angle: number) => void;
        targetStatus: (previous: TargetStatus | null, target: {id: string; shield?: number; maxShield?: number; hp: number; maxHp: number} | undefined, time: number) => TargetStatus | null;
        paintTargetStatus: (ctx: import('./gpu-ui-types').PaintContext, x: number, y: number, status: TargetStatus) => void;
        mount: (host: HTMLElement) => {
            render: (view: HudView) => void;
            cycleRadarRange: () => void;
        };
    };
    mumble: {
        defaults: Voice;
        presets: Record<string, Partial<Voice>>;
        analyze: (text: string, options?: Partial<Voice>) => SpeechPlan;
        render: (plan: SpeechPlan, sampleRate?: number, options?: {
            style?: string;
        }) => Float32Array;
        radioNoise: (speechSamples: number, sampleRate: number, options?: TransmissionOptions) => RadioNoise;
        radioNoiseAt: (pattern: RadioNoise, time: number) => {strength: number; squelch: number; burst: number; chirp: number; carrier: number};
        transmit: (samples: Float32Array, sampleRate: number, options?: TransmissionOptions) => {
            samples: Float32Array;
            speechOffset: number;
            duration: number;

        };
    };
    flightComms: {
        create: () => CommsState;
        step: (state: CommsState, dt: number, combat: Combat, busy: boolean, random?: () => number, player?: FlightState) => Line | null;
        compose: (kind: string, data: LineData, missionId?:string|boolean) => Choices;
        numberWords: (value: unknown) => string;
        contactData: (player: Pose | undefined, point: Vector) => Contact | null;
        pickLine: (state: CommsState, choices: Choices, random: () => number) => string;
        voiceOptions: (preset: Partial<Voice>, emotion?: Feeling) => Partial<Voice>;
        pilotVoice: (craft?: Identity | null) => Partial<Voice> & {
            seed: number;
        };
        mount: (panel: HTMLElement, toggle: HTMLElement) => {
            speakerId: () => string | null;
            unlock: () => void;
            pause: () => void;
            reset: () => void;
            update: (dt: number, combat: Combat, player: FlightState) => void;
        };
    };
};
export type Elements = {
    'watch-profile':HTMLSelectElement;
    'watch-opponent-profile':HTMLSelectElement;
    'watch-weapon':HTMLSelectElement;
    'watch-defense':HTMLSelectElement;
    'watch-art':HTMLSelectElement;
    'watch-enemy-art':HTMLSelectElement;
    'watch-pilot': HTMLSelectElement;
    'watch-start': HTMLSelectElement;
    'watch-style': HTMLSelectElement;
    'watch-skill': HTMLSelectElement;
    'watch-seed': HTMLInputElement;
    'watch-speed': HTMLSelectElement;
    'watch-camera': HTMLSelectElement;
    'watch-panel': HTMLElement;
    'watch-play': HTMLButtonElement;
    'watch-restart': HTMLButtonElement;
    'watch-readout': HTMLElement;
    'controller-layout': HTMLElement;
    'steering-preset': HTMLSelectElement;
    'volume': HTMLInputElement;
    'breath': HTMLInputElement;
    'tremor': HTMLInputElement;
    'roughness': HTMLInputElement;
    'variation': HTMLInputElement;
    'enunciation': HTMLInputElement;
    'speed': HTMLInputElement;
    'contour': HTMLInputElement;
    'clipping': HTMLInputElement;
    'creak': HTMLInputElement;
    'nasality': HTMLInputElement;
    'brightness': HTMLInputElement;
    'formant3': HTMLInputElement;
    'formant2': HTMLInputElement;
    'formant1': HTMLInputElement;
    'resonance': HTMLInputElement;
    'pitch': HTMLInputElement;
    'ally-art': HTMLSelectElement;
    'ally-color': HTMLInputElement;
    'ally-credit': HTMLElement;
    'art-credit': HTMLElement;
    'bindings': HTMLElement;
    'channel': HTMLSelectElement;
    'combat-mode': HTMLSelectElement;
    'combat-status': HTMLElement;
    'combat-toggle': HTMLInputElement;
    'comms': HTMLElement;
    'comms-history': HTMLElement;
    'comms-voice': HTMLButtonElement;
    'controls': HTMLElement;
    'deadzone': HTMLInputElement;
    'rumble': HTMLInputElement;
    'device': HTMLSelectElement;
    'device-live': HTMLElement;
    'device-status': HTMLElement;
    'dialogue-size': HTMLInputElement;
    'diameter': HTMLInputElement;
    'draw-enemies': HTMLInputElement;
    'draw-mothership': HTMLInputElement;
    'emotion': HTMLSelectElement;
    'enemy-art': HTMLSelectElement;
    'enemy-color': HTMLInputElement;
    'face': HTMLElement;
    'faction-paint': HTMLInputElement;
    'flat-materials': HTMLInputElement;
    'fly': HTMLButtonElement;
    'fps-cap': HTMLSelectElement;
    'gun': HTMLSelectElement;
    'gun-stats': HTMLElement;
    'hud-help': HTMLElement;
    'hull-meter': HTMLMeterElement;
    'input-mode': HTMLSelectElement;
    'instruments': HTMLElement;
    'integrity': HTMLElement;
    'launch': HTMLElement;
    'metadata': HTMLElement;
    'military-paints': HTMLElement;
    'mouth': HTMLElement;
    'paint-color': HTMLInputElement;
    'paint-enabled': HTMLInputElement;
    'perf-enabled': HTMLInputElement;
    'perf-overlay': HTMLElement;
    'perf-reset': HTMLButtonElement;
    'play': HTMLButtonElement;
    'preset': HTMLSelectElement;
    'profile': HTMLSelectElement;
    'provenance': HTMLAnchorElement;
    'radio-effects': HTMLInputElement;
    'radio-effects-value': HTMLOutputElement;
    'rear-view': HTMLButtonElement;
    'render-mode': HTMLSelectElement;
    'render-scale': HTMLSelectElement;
    'reset': HTMLButtonElement;
    'reset-view': HTMLButtonElement;
    'restart-training': HTMLButtonElement;
    'reticle': HTMLElement;
    'sample': HTMLButtonElement;
    'seed': HTMLInputElement;
    'sensitivity': HTMLInputElement;
    'shield-meter': HTMLMeterElement;
    'ship-model': HTMLSelectElement;
    'show-engines': HTMLInputElement;
    'source': HTMLAnchorElement;
    'speaker': HTMLElement;
    'speed-value': HTMLElement;
    'spin': HTMLButtonElement;
    'stats': HTMLElement;
    'status': HTMLElement;
    'stop': HTMLButtonElement;
    'subtitle': HTMLElement;
    'target-camera': HTMLElement;
    'target-detail': HTMLElement;
    'target-hull': HTMLMeterElement;
    'target-shield': HTMLMeterElement;
    'target-info': HTMLElement;
    'target-label': HTMLElement;
    'telemetry': HTMLElement;
    'test-radio': HTMLButtonElement;
    'text': HTMLTextAreaElement;
    'thrust-meter': HTMLMeterElement;
    'thrust-value': HTMLElement;
    'viewer': HTMLElement;
    'wave': HTMLCanvasElement;
    'weapon-name': HTMLElement;
    'weapons': HTMLElement;
};
export type ElementsGetter = <K extends keyof Elements>(id: K) => Elements[K];
export type VoiceNumberKey = Exclude<keyof Voice, "compactWords" | "emotion">;
declare module '../src/types' {
    interface DriftworksNamespace extends Partial<ExperimentModules> {
        gpuUi?: {create:(host:HTMLElement,options?:{preserveDrawingBuffer?:boolean;nativeOnly?:boolean})=>import('./gpu-ui-types').GpuUi;frame:(canvas:HTMLCanvasElement)=>import('./gpu-ui-types').NativeFrame|undefined;color:(value:string|CanvasGradient|CanvasPattern)=>number[]};
        aegisFlightAsset?: AegisFlightAsset;
        hyperbolicBattle?:{create:()=>AegisFlightRig};
        aegisSim?:{create:(options?:AegisRigOptions)=>AegisSimulation};
        aegisVisual?:{create:(simulation:AegisSimulation,options?:AegisRigOptions)=>Pick<AegisFlightRig,'geometry'|'effects'|'setSurfaceDetail'>&{sync:()=>void};inspect:(units:number)=>Pick<AegisFlightRig,'geometry'|'effects'>;load:(inspection?:boolean)=>Promise<unknown>};
        aegisBattle?:Pick<NonNullable<DriftworksNamespace['aegisFlight']>,'createBattle'|'createEllisPatrol'>;
        aegisFlight?: {create:(options?:AegisRigOptions)=>AegisFlightRig;createBattle:(options?:{battlefield?:boolean;bridge?:boolean})=>AegisFlightRig;createEllisPatrol:()=>AegisFlightRig;load:()=>Promise<unknown>};
        fighterCockpit?: {crew:{vertices:number[];color:[number,number,number];name:string}[];chair:{vertices:number[];color:[number,number,number];name:string}[]};
        retailFlightProfiles?: Profile[];
        retailWeapons?: Weapon[];
        retailMissiles?:import('./missile-types').RetailMissiles;
        flightMissiles?:import('./missile-types').MissileApi;
        shipPacks?: Pack[];
        originalShipModels?: {id:string;name:string;author:string;provenance:string;study:string;geometry:(units:number)=>Batch[]}[];
    }
}

export type SpeechWorkerRequest = {kind: 'init'; url: string} | {kind: 'render'; id: number; plan: SpeechPlan; radioSeed: number};
export type SpeechWorkerResult = {id: number; samples: Float32Array; noise: RadioNoise; speechOffset: number; duration: number};
export type SpeechWorkerScope = {
    window: unknown;
    importScripts: (...urls: string[]) => void;
    onmessage: ((event: MessageEvent<SpeechWorkerRequest>) => void) | null;
    postMessage: (message: SpeechWorkerResult, transfer: ArrayBuffer[]) => void;
};
