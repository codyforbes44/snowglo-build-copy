export const roles=['viewer','resident','builder','admin'] as const;
export type Role=typeof roles[number]|'owner';
export type Status='active'|'pending'|'suspended';
// founderPass is granted by the Stripe webhook (app/api/webhooks/stripe) and
// backs the 'founder' capability below. Optional so older fixtures stay valid.
export type Member={id:string;email:string;name:string;role:Role;status:Status;joinedAt:string;lastSeen:string;revision:number;founderPass?:number;founderPassAt?:string|null};
export const roleLabels:Record<Role,string>={owner:'Owner',admin:'Admin',builder:'Builder',resident:'Resident',viewer:'Viewer'};
export const roleDescriptions:Record<Role,string>={owner:'Full access, including appointing admins. Owner access is protected.',admin:'Manage members and approvals, customize a resident, and create places.',builder:'Customize a resident and create places on the island.',resident:'Customize and save a personal resident.',viewer:'Explore the island without saving a resident or creating places.'};
export type Capability='resident'|'create'|'admin'|'founder';
export function can(member:Member|null,action:Capability){
 if(!member||member.status!=='active')return false;
 if(action==='founder')return member.founderPass===1;
 if(action==='admin')return member.role==='owner'||member.role==='admin';
 if(action==='create')return ['owner','admin','builder'].includes(member.role);
 return member.role!=='viewer';
}
export function canManage(actor:Member,target:Member,nextRole:Role){
 return can(actor,'admin')&&actor.id!==target.id&&target.role!=='owner'&&nextRole!=='owner'&&(actor.role==='owner'||(target.role!=='admin'&&nextRole!=='admin'));
}
export function accessMessage(member:Member|null,action:Capability){
 if(!member)return 'Sign in to continue.';
 if(member.status==='pending')return 'Your membership is awaiting approval. You can still explore the public island.';
 if(member.status==='suspended')return 'Your account access is suspended. Contact a community admin.';
 return action==='create'?'A Builder or Admin role is needed to create places.':action==='admin'?'Admin access is required.':action==='founder'?'A Founder Pass is required for this.':'A Resident, Builder, or Admin role is needed to save a resident.';
}
