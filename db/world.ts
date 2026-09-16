import { env } from 'cloudflare:workers';
export function worldDb(){if(!env.DB)throw new Error('World database unavailable');return env.DB;}
