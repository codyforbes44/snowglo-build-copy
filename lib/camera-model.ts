export type CameraPreset='first'|'rear'|'front'|'left'|'right'|'orbit';
export type CameraState={preset:CameraPreset;azimuth:number;elevation:number;distance:number};
export const cameraLabels:Record<CameraPreset,string>={first:'First person',rear:'Rear view',front:'Front view',left:'Left side',right:'Right side',orbit:'Free orbit'};
export const defaultCamera:CameraState={preset:'first',azimuth:0,elevation:10,distance:3.2};
export const cameraAngles={rear:0,front:180,left:270,right:90};
export function orbitCamera(current:CameraState,patch:Partial<Omit<CameraState,'preset'>>):CameraState{
 const value=(key:'azimuth'|'elevation'|'distance')=>Number.isFinite(patch[key])?patch[key]!:current[key];
 return {preset:'orbit',azimuth:((value('azimuth')%360)+360)%360,elevation:Math.max(-20,Math.min(65,value('elevation'))),distance:Math.max(1.5,Math.min(7,value('distance')))};
}
