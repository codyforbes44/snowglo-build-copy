import { sqliteTable,text,integer,index } from 'drizzle-orm/sqlite-core';
export const creations=sqliteTable('creations',{
 id:text('id').primaryKey(),plot:integer('plot').notNull().unique(),name:text('name').notNull(),creator:text('creator').notNull(),kind:text('kind').notNull(),createdAt:text('created_at').notNull(),ownerId:text('owner_id'),
});
export const residents=sqliteTable('residents',{
 ownerKey:text('owner_key').primaryKey(),appearance:text('appearance').notNull(),updatedAt:text('updated_at').notNull(),
});
export const members=sqliteTable('members',{
 id:text('id').primaryKey(),email:text('email').notNull(),name:text('name').notNull(),
 role:text('role').notNull().default('resident'),status:text('status').notNull().default('active'),
 joinedAt:text('joined_at').notNull(),lastSeen:text('last_seen').notNull(),revision:integer('revision').notNull().default(0),
});
export const siteOwner=sqliteTable('site_owner',{
 id:text('id').primaryKey(),userId:text('user_id').notNull().unique(),
});
export const communitySettings=sqliteTable('community_settings',{
 id:text('id').primaryKey(),requireApproval:integer('require_approval').notNull().default(0),revision:integer('revision').notNull().default(0),
});
export const accessEvents=sqliteTable('access_events',{
 id:text('id').primaryKey(),actorId:text('actor_id').notNull(),actorName:text('actor_name').notNull(),targetName:text('target_name').notNull(),action:text('action').notNull(),detail:text('detail').notNull(),occurredAt:text('occurred_at').notNull(),
},table=>[index('access_events_occurred_at_idx').on(table.occurredAt)]);
export const sharedRooms=sqliteTable('shared_rooms',{
 id:text('id').primaryKey(),state:text('state').notNull(),revision:integer('revision').notNull().default(0),updatedAt:integer('updated_at').notNull(),
});
export const socialPreferences=sqliteTable('social_preferences',{
 userId:text('user_id').primaryKey(),preferences:text('preferences').notNull(),updatedAt:integer('updated_at').notNull(),
});
export const roomSignals=sqliteTable('room_signals',{
 id:text('id').primaryKey(),sender:text('sender').notNull(),recipient:text('recipient').notNull(),session:text('session').notNull(),payload:text('payload').notNull(),createdAt:integer('created_at').notNull(),
},table=>[index('room_signals_recipient_session_idx').on(table.recipient,table.session),index('room_signals_created_at_idx').on(table.createdAt)]);

export const residentLife=sqliteTable('resident_life',{userId:text('user_id').primaryKey(),data:text('data').notNull(),revision:integer('revision').notNull().default(0)});
