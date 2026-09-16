'use client';
import {useEffect,useState} from 'react';
import {Camera,Eye,RotateCcw,RotateCw,ChevronDown,X} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Popover,PopoverContent,PopoverTrigger} from '@/components/ui/popover';
import {Slider} from '@/components/ui/slider';
import {cameraLabels,type CameraState,type CameraPreset} from '@/lib/camera-model';
import './camera-controls.css';

type Props={view:CameraState;disabled:boolean;onPreset:(preset:CameraPreset)=>void;onOrbit:(patch:Partial<Omit<CameraState,'preset'>>)=>void;onOpen:()=>void};
export default function CameraControls({view,disabled,onPreset,onOrbit,onOpen}:Props){
 const [open,setOpen]=useState(false);
 useEffect(()=>{if(disabled)setOpen(false);},[disabled]);
 const external=view.preset!=='first';
 return <Popover open={open} onOpenChange={value=>{setOpen(value);if(value)onOpen();}}>
  <PopoverTrigger asChild><Button variant="ghost" className="camera-trigger" disabled={disabled} aria-label={'Camera view: '+cameraLabels[view.preset]}><Camera/><span>{cameraLabels[view.preset]}</span><ChevronDown/></Button></PopoverTrigger>
  <PopoverContent className="camera-panel" side="bottom" align="end" sideOffset={12} collisionPadding={12} aria-labelledby="camera-heading">
   <div className="camera-panel-heading"><div><span className="eyebrow">YOUR POINT OF VIEW</span><h2 id="camera-heading">Camera view</h2></div><Button variant="ghost" size="icon" aria-label="Close camera controls" onClick={()=>setOpen(false)}><X/></Button></div>
   <Button variant="outline" className="camera-first" aria-pressed={!external} onClick={()=>onPreset('first')}><Eye/><span>First person<small>Through your resident’s eyes</small></span></Button>
   <div className="camera-presets" role="group" aria-label="View the avatar from">{(['rear','front','left','right'] as const).map(preset=><Button key={preset} variant="outline" aria-pressed={view.preset===preset} onClick={()=>onPreset(preset)}>{cameraLabels[preset]}</Button>)}</div>
   {external?<>
    <div className="camera-adjustment"><div><label id="camera-orbit-label">Rotate around resident</label><output>{Math.round(view.azimuth)}°</output></div><Slider ref={node=>{node?.querySelector('[role="slider"]')?.setAttribute('aria-labelledby','camera-orbit-label');}} aria-labelledby="camera-orbit-label" value={[view.azimuth]} min={0} max={360} step={1} onValueChange={([azimuth])=>onOrbit({azimuth})}/></div>
    <div className="camera-rotate"><Button variant="outline" aria-label="Rotate camera left 30 degrees" onClick={()=>onOrbit({azimuth:view.azimuth-30})}><RotateCcw/>Rotate left</Button><Button variant="outline" aria-label="Rotate camera right 30 degrees" onClick={()=>onOrbit({azimuth:view.azimuth+30})}><RotateCw/>Rotate right</Button></div>
    <div className="camera-adjustment"><div><label id="camera-tilt-label">Tilt</label><output>{Math.round(view.elevation)}°</output></div><Slider ref={node=>{node?.querySelector('[role="slider"]')?.setAttribute('aria-labelledby','camera-tilt-label');}} aria-labelledby="camera-tilt-label" value={[view.elevation]} min={-20} max={65} step={1} onValueChange={([elevation])=>onOrbit({elevation})}/></div>
    <div className="camera-adjustment"><div><label id="camera-distance-label">Distance</label><output>{view.distance.toFixed(1)} m</output></div><Slider ref={node=>{node?.querySelector('[role="slider"]')?.setAttribute('aria-labelledby','camera-distance-label');}} aria-labelledby="camera-distance-label" value={[view.distance]} min={1.5} max={7} step={.1} onValueChange={([distance])=>onOrbit({distance})}/></div>
    <p>Drag the world to orbit. Scroll or pinch to zoom. Movement controls turn and move your resident.</p>
    <Button className="camera-reset" variant="ghost" onClick={()=>onPreset(view.preset==='orbit'?'rear':view.preset)}><RotateCcw/>Reset view</Button>
   </>:<p>Drag to look around. Choose another angle to see your resident and rotate freely around them.</p>}
  </PopoverContent>
 </Popover>;
}
