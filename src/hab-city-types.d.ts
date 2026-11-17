export interface CityBox {deck:number;x:number;angle:number;width:number;depth:number;height:number;kind:string}
export interface CityRide {target:number|'hub'|'tram'|'district'|'spine';hab?:number;startP?:number[];duration?:number;elapsed:number;startR?:number;startPhase?:number;lockPhase?:number;endPhase?:number}
export interface CityState {hab:number;p:number[];v:number[];deck:number;grounded:boolean;mode:string;time:number;phase:number;ride:CityRide|null;flight:boolean;cabinPhase?:number;cabinOmega?:number}
export interface CityInput {axial?:number;around?:number;jump?:boolean;move?:number[];brake?:boolean}
export interface CameraState {q:number[];supportUp:number[]}
export interface Pose {eye:number[];right:number[];up:number[];back:number[]}
export interface CameraControl {create():CameraState;update(state:CameraState,body:{p:number[];grounded:boolean},dt:number,localUp?:number[]):void;movement(state:CameraState,body:{p:number[]},forward:number,strafe:number,speed:number,free?:boolean,localUp?:number[],vertical?:number):number[];look(state:CameraState,dx:number,dy:number):void;pose(state:CameraState,body:{p:number[]}):Pose}
export interface Vec {x:number;y:number;z:number;set(x:number,y:number,z:number):Vec;fromArray(a:number[]):Vec;toArray():number[];copy(v:Vec):Vec;clone():Vec;add(v:Vec):Vec;sub(v:Vec):Vec;addScaledVector(v:Vec,n:number):Vec;multiplyScalar(n:number):Vec;normalize():Vec;length():number;applyQuaternion(q:Quat):Vec}
export interface Quat {copy(q:Quat):Quat;clone():Quat;setFromRotationMatrix(m:Matrix):Quat;setFromAxisAngle(v:Vec,n:number):Quat;setFromUnitVectors(a:Vec,b:Vec):Quat;premultiply(q:Quat):Quat}
export interface Matrix {elements:number[];makeBasis(a:Vec,b:Vec,c:Vec):Matrix;clone():Matrix;copy(m:Matrix):Matrix}
export interface Texture {wrapS:number;wrapT:number;colorSpace:string}
export interface Material {map?:Texture;color:{setHex(n:number):void};clone():Material}
export interface Geometry {uuid:string;setAttribute(name:string,attribute:object):void;computeBoundingSphere():void}
export interface Node {material?:Material;clone():Node;count:number;frustumCulled:boolean;instanceMatrix:{needsUpdate:boolean};position:Vec;scale:Vec&{setScalar(n:number):void};quaternion:Quat;rotation:{x:number;y:number;z:number};visible:boolean;name:string;children:Node[];matrix:Matrix;matrixAutoUpdate:boolean;add(...nodes:Node[]):void;updateMatrix():void;updateMatrixWorld():void;setMatrixAt(i:number,m:Matrix):void;computeBoundingSphere():void}
export interface Camera extends Node {aspect:number;matrixWorld:Matrix;updateProjectionMatrix():void}
export interface Renderer {domElement:HTMLCanvasElement;toneMapping:number;toneMappingExposure:number;info:{render:{calls:number;triangles:number}};setPixelRatio(n:number):void;getPixelRatio():number;setSize(w:number,h:number,style:boolean):void;render(scene:Node,camera:Camera):void}
export interface Three {
 Vector3:new(x?:number,y?:number,z?:number)=>Vec;Quaternion:new()=>Quat;Matrix4:new()=>Matrix;Object3D:new()=>Node;Scene:new()=>Node;Group:new()=>Node;
 Color:new(r:number,g?:number,b?:number)=>object;
 WebGLRenderer:new(options:{alpha:boolean;antialias:boolean})=>Renderer;PerspectiveCamera:new(fov:number,aspect:number,near:number,far:number)=>Camera;
 AmbientLight:new(color:number,intensity:number)=>Node;DirectionalLight:new(color:number,intensity:number)=>Node;
 MeshStandardMaterial:new(options:{color:number|object;roughness?:number;side?:number;transparent?:boolean;opacity?:number;depthWrite?:boolean;metalness?:number})=>Material;
 MeshBasicMaterial:new(options:{color?:number|object;map?:Texture;side?:number})=>Material;
 BoxGeometry:new(w:number,h:number,d:number)=>Geometry;CylinderGeometry:new(rt:number,rb:number,h:number,segments:number,heightSegments?:number,open?:boolean)=>Geometry;
 SphereGeometry:new(r:number,width:number,height:number)=>Geometry;
 TorusGeometry:new(r:number,t:number,radial:number,tubular:number)=>Geometry;CircleGeometry:new(r:number,n:number)=>Geometry;RingGeometry:new(inner:number,outer:number,n:number)=>Geometry;PlaneGeometry:new(w:number,h:number)=>Geometry;
 BufferGeometry:new()=>Geometry;Float32BufferAttribute:new(data:number[],size:number)=>object;Mesh:new(geometry:Geometry,material:Material)=>Node;InstancedMesh:new(geometry:Geometry,material:Material,count:number)=>Node;CanvasTexture:new(canvas:HTMLCanvasElement)=>Texture;
 DoubleSide:number;RepeatWrapping:number;SRGBColorSpace:string;ACESFilmicToneMapping:number;
}
declare global {interface Window {HabitatNation:{createNation(options:{mode:string}):SocialNation};habCity:{state:CityState;[key:string]:unknown}}}

export interface SocialLocation {hab:number;kind:string;deck?:number;stop?:number;sector?:number}
export interface SocialPerson {id:number;activity:string;location:SocialLocation;destination:SocialLocation;progress:number;remaining:number}
export interface SocialNation {resident(id:number,time:number):SocialPerson}
export interface SocialActor {id:number;x:number;y:number;dirX:number;dirY:number;moving:boolean;visible:boolean;distance:number;person:SocialPerson;path:number[][];goal:number[];hideAtGoal:boolean}
