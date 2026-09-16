import {defaultResident,type Resident} from './resident-data';

export const sameResident=(a:Resident,b:Resident)=>Object.keys(a).every(key=>a[key as keyof Resident]===b[key as keyof Resident]);
export type ResidentEditor={draft:Resident;saved:Resident|null;past:Resident[];future:Resident[];transaction:{before:Resident;future:Resident[];recorded:boolean}|null};
export type EditorAction={type:'change';patch:Partial<Resident>}|{type:'begin'|'end'|'undo'|'redo'}|{type:'saved';resident:Resident};
export function createResidentEditor(initial:Resident|null):ResidentEditor{return {draft:{...(initial??defaultResident)},saved:initial?{...initial}:null,past:[],future:[],transaction:null};}
function endEdit(state:ResidentEditor):ResidentEditor{
 const t=state.transaction;if(!t)return state;
 return {...state,past:t.recorded&&sameResident(t.before,state.draft)?state.past.slice(0,-1):state.past,future:t.recorded&&sameResident(t.before,state.draft)?t.future:state.future,transaction:null};
}
export function residentEditorReducer(state:ResidentEditor,action:EditorAction):ResidentEditor{
 if(action.type==='begin')return state.transaction?state:{...state,transaction:{before:state.draft,future:state.future,recorded:false}};
 if(action.type==='end')return endEdit(state);
 if(action.type==='change'){
  const next={...state.draft,...action.patch};if(sameResident(next,state.draft))return state;
  return {...state,draft:next,past:state.transaction?.recorded?state.past:[...state.past,state.transaction?.before??state.draft].slice(-50),future:[],transaction:state.transaction?{...state.transaction,recorded:true}:null};
 }
 if(action.type==='saved')return {...endEdit(state),draft:{...action.resident},saved:{...action.resident}};
 const current=endEdit(state);
 if(action.type==='undo'){const previous=current.past.at(-1);return previous?{...current,draft:previous,past:current.past.slice(0,-1),future:[...current.future,current.draft]}:current;}
 const next=current.future.at(-1);return next?{...current,draft:next,past:[...current.past,current.draft].slice(-50),future:current.future.slice(0,-1)}:current;
}
