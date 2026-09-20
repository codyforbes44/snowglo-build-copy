import {env} from 'cloudflare:workers';
import {worldDb} from '@/db/world';
import type {Member} from './access-policy';

/**
 * Canonical owner-identity module — the single source of truth for "who is the
 * site owner" behind every admin gate (admin UI in app/admin/page.tsx and the
 * admin API in app/api/admin/route.ts, via lib/membership.ts).
 *
 * The owner is identified by a STABLE, provider-issued user ID, never by bare
 * email equality (an email address can be reassigned; the provider user ID
 * cannot):
 * - Google sign-in: `google:<sub>`, where `sub` is the verified OIDC subject
 *   claim (see `googleUserKey` in app/google-auth.ts).
 * (ChatGPT header identity was removed in 2026-09-20: the
 * `oai-authenticated-user-*` headers are unverifiable and no longer trusted —
 * see app/chatgpt-auth.ts.)
 *
 * Both providers surface that stable ID as `user.userId` on the session user
 * (see `getSiteUser` in app/site-auth.ts). The owner's user ID is pinned into
 * the `site_owner` D1 table the first time the owner signs in (first binder
 * wins) and every authorization check below compares that stored ID against
 * the session's `userId`.
 *
 * `SNOWGLO_OWNER_EMAIL` is consulted ONLY for that one-time bootstrap binding
 * in `registerMember` (lib/membership.ts). It is never used to authorize a
 * request.
 */

const SITE_OWNER_ROW_ID='primary';

/** The single configured owner email, used only for the initial owner binding. */
export function ownerBootstrapEmail():string|undefined{
 const email=(env as unknown as Record<string,string|undefined>).SNOWGLO_OWNER_EMAIL?.trim().toLowerCase();
 return email||undefined;
}

/** The stable owner user ID pinned in the `site_owner` table, if bound yet. */
export async function siteOwnerUserId():Promise<string|null>{
 const row=await worldDb().prepare('SELECT user_id FROM site_owner WHERE id=?').bind(SITE_OWNER_ROW_ID).first<{user_id:string}>();
 return row?.user_id??null;
}

/** True when `userId` is the pinned site-owner identity. */
export async function isSiteOwnerId(userId:string|undefined|null):Promise<boolean>{
 if(!userId)return false;
 return (await siteOwnerUserId())===userId;
}

/** True when the session user's stable ID is the pinned site-owner identity. */
export async function isSiteOwner(user:{userId?:string|null}|null|undefined):Promise<boolean>{
 return isSiteOwnerId(user?.userId);
}

/**
 * Sync owner check for Member rows whose role was already resolved against
 * `site_owner` (see `memberSelect` in lib/membership.ts): role `'owner'`
 * means the member's stable ID matched the pinned owner identity.
 */
export function isOwnerMember(member:Pick<Member,'role'>|null|undefined):boolean{
 return member?.role==='owner';
}
