import {z} from 'zod';

export const skinTones=[{name:'Porcelain',color:'#f7dfd0'},{name:'Sand',color:'#e9bd9c'},{name:'Honey',color:'#cf9771'},{name:'Bronze',color:'#a9704b'},{name:'Umber',color:'#805238'},{name:'Deep',color:'#4e3328'}];
// Index 6 in hairColors/outfitColors is founder-exclusive (Founder Pass).
// The free tier keeps indices 0–5 exactly as before — no takeaways.
export const hairColors=[{name:'Espresso',color:'#211711'},{name:'Chestnut',color:'#593222'},{name:'Copper',color:'#9a4b28'},{name:'Golden blonde',color:'#bd9455'},{name:'Ash blonde',color:'#c8b99b'},{name:'Silver',color:'#bfc3c8'},{name:'Founder gold',color:'#c9a24b'}];
export const eyeColors=[{name:'Hazel',color:'#8c793e'},{name:'Brown',color:'#51351e'},{name:'Green',color:'#587c58'},{name:'Blue',color:'#587f9b'},{name:'Grey',color:'#8c999f'}];
export const outfitColors=[{name:'Onyx',color:'#17191d'},{name:'Ivory',color:'#e5dfd1'},{name:'Sea glass',color:'#426c61'},{name:'Sienna',color:'#985e45'},{name:'Midnight',color:'#253a56'},{name:'Bordeaux',color:'#652d42'},{name:'Founder violet',color:'#6b4a9e'}];
export const residentSchema=z.object({
 name:z.string().trim().min(2).max(32),skin:z.number().int().min(0).max(5),hairColor:z.number().int().min(0).max(6),eyes:z.number().int().min(0).max(4),hair:z.enum(['flowing','bob','ponytail','founderCrest']),outfit:z.enum(['evening','linen','casual','founderRegalia']),outfitColor:z.number().int().min(0).max(6),height:z.number().int().min(150).max(195),build:z.number().int().min(0).max(100),faceWidth:z.number().int().min(0).max(100),jaw:z.number().int().min(0).max(100),nose:z.number().int().min(0).max(100),lips:z.number().int().min(0).max(100),eyeSize:z.number().int().min(0).max(100),smile:z.number().int().min(0).max(100),freckles:z.number().int().min(0).max(100),earrings:z.boolean(),necklace:z.boolean(),motion:z.boolean(),
}).strict();
export type Resident=z.infer<typeof residentSchema>;
export const defaultResident:Resident={name:'Resident',skin:2,hairColor:0,eyes:0,hair:'flowing',outfit:'evening',outfitColor:0,height:172,build:45,faceWidth:45,jaw:40,nose:45,lips:65,eyeSize:50,smile:12,freckles:18,earrings:true,necklace:false,motion:true};
export const residentPresets=[{name:'After sunset',description:'Flowing hair · satin',value:{...defaultResident}},{name:'Coastal morning',description:'Soft bob · linen',value:{...defaultResident,hair:'bob',outfit:'linen',outfitColor:1,hairColor:1,smile:28} as Resident},{name:'Island wanderer',description:'Ponytail · everyday',value:{...defaultResident,hair:'ponytail',outfit:'casual',outfitColor:2,earrings:false,smile:20} as Resident}];

// --- Founder Pass exclusives (Phase 4b) ---
// The founder hairstyle/outfit are data-level exclusives today: no new 3D
// silhouettes exist yet, so the avatar pipeline falls back to the closest
// existing geometry (founderCrest → flowing, founderRegalia → evening) until
// the art is built. The founder palette entries are real colors and render
// exactly. ART GAP: model distinct silhouettes before advertising the pack
// as visually unique.
export const FOUNDER_HAIR='founderCrest' as const;
export const FOUNDER_OUTFIT='founderRegalia' as const;
export const FOUNDER_HAIR_COLOR_INDEX=6;
export const FOUNDER_OUTFIT_COLOR_INDEX=6;

/** True when an appearance uses any Founder-Pass-exclusive surface. */
export function usesFounderCosmetics(appearance:{hair:string;outfit:string;hairColor:number;outfitColor:number}):boolean{
 return appearance.hair===FOUNDER_HAIR||appearance.outfit===FOUNDER_OUTFIT||appearance.hairColor===FOUNDER_HAIR_COLOR_INDEX||appearance.outfitColor===FOUNDER_OUTFIT_COLOR_INDEX;
}
