import {z} from 'zod';

export const skinTones=[{name:'Porcelain',color:'#f7dfd0'},{name:'Sand',color:'#e9bd9c'},{name:'Honey',color:'#cf9771'},{name:'Bronze',color:'#a9704b'},{name:'Umber',color:'#805238'},{name:'Deep',color:'#4e3328'}];
export const hairColors=[{name:'Espresso',color:'#211711'},{name:'Chestnut',color:'#593222'},{name:'Copper',color:'#9a4b28'},{name:'Golden blonde',color:'#bd9455'},{name:'Ash blonde',color:'#c8b99b'},{name:'Silver',color:'#bfc3c8'}];
export const eyeColors=[{name:'Hazel',color:'#8c793e'},{name:'Brown',color:'#51351e'},{name:'Green',color:'#587c58'},{name:'Blue',color:'#587f9b'},{name:'Grey',color:'#8c999f'}];
export const outfitColors=[{name:'Onyx',color:'#17191d'},{name:'Ivory',color:'#e5dfd1'},{name:'Sea glass',color:'#426c61'},{name:'Sienna',color:'#985e45'},{name:'Midnight',color:'#253a56'},{name:'Bordeaux',color:'#652d42'}];
export const bodyTypeKeys=['base','masculine','athletic'] as const;
export type BodyType=typeof bodyTypeKeys[number];
export const bodyTypes:[BodyType,string,string][]=[['base','Original','The classic island look'],['masculine','Masculine','Broader shoulders, straighter waist, stronger jaw'],['athletic','Athletic','V-taper build with defined muscle shape']];
export const residentSchema=z.object({
 name:z.string().trim().min(2).max(32),skin:z.number().int().min(0).max(5),hairColor:z.number().int().min(0).max(5),eyes:z.number().int().min(0).max(4),hair:z.enum(['flowing','bob','ponytail']),outfit:z.enum(['evening','linen','casual']),outfitColor:z.number().int().min(0).max(5),height:z.number().int().min(150).max(195),build:z.number().int().min(0).max(100),faceWidth:z.number().int().min(0).max(100),jaw:z.number().int().min(0).max(100),nose:z.number().int().min(0).max(100),lips:z.number().int().min(0).max(100),eyeSize:z.number().int().min(0).max(100),smile:z.number().int().min(0).max(100),freckles:z.number().int().min(0).max(100),earrings:z.boolean(),necklace:z.boolean(),motion:z.boolean(),
 bodyType:z.enum(bodyTypeKeys).default('base'),age:z.number().int().min(0).max(100).default(30),
}).strict();
export type Resident=z.infer<typeof residentSchema>;
export const defaultResident:Resident={name:'Resident',skin:2,hairColor:0,eyes:0,hair:'flowing',outfit:'evening',outfitColor:0,height:172,build:45,faceWidth:45,jaw:40,nose:45,lips:65,eyeSize:50,smile:12,freckles:18,earrings:true,necklace:false,motion:true,bodyType:'base',age:30};
export const residentPresets=[{name:'After sunset',description:'Flowing hair · satin',value:{...defaultResident}},{name:'Coastal morning',description:'Soft bob · linen',value:{...defaultResident,hair:'bob',outfit:'linen',outfitColor:1,hairColor:1,smile:28} as Resident},{name:'Island wanderer',description:'Ponytail · everyday',value:{...defaultResident,hair:'ponytail',outfit:'casual',outfitColor:2,earrings:false,smile:20} as Resident}];
