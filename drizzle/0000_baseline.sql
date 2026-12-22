-- The database was created before the migrations: there, this one does nothing
DO $$ BEGIN
IF to_regclass('public.users') IS NULL THEN
CREATE TABLE "classes" (
	"id" serial PRIMARY KEY NOT NULL,
	"student_id" integer NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"minutes" integer NOT NULL,
	"status" text DEFAULT 'scheduled' NOT NULL,
	"regular" boolean DEFAULT true NOT NULL,
	"makeup_of" integer,
	"subject" text DEFAULT '' NOT NULL,
	"topic" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"moved_from" timestamp with time zone,
	"meet_link" text,
	"google_event_id" text DEFAULT replace(gen_random_uuid()::text, '-', '') NOT NULL,
	"google_synced" text
);

CREATE TABLE "google_deletions" (
	"google_event_id" text PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL
);

CREATE TABLE "login_failures" (
	"email" text NOT NULL,
	"ip" text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"student_id" integer NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"text" text NOT NULL
);

CREATE TABLE "meetings" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"google_event_id" text NOT NULL,
	"meet_url" text NOT NULL,
	"title" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"attendees" jsonb NOT NULL,
	CONSTRAINT "meetings_googleEventId_unique" UNIQUE("google_event_id")
);

CREATE TABLE "sessions" (
	"token" text PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL
);

CREATE TABLE "students" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"name" text NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"starts_on" date,
	"slots" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"minutes" integer DEFAULT 60 NOT NULL,
	"scheduled_until" date,
	"active" boolean DEFAULT true NOT NULL,
	"share_token" text DEFAULT gen_random_uuid()::text NOT NULL,
	CONSTRAINT "students_shareToken_unique" UNIQUE("share_token")
);

CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"google_email" text,
	"google_token" text,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);

ALTER TABLE "classes" ADD CONSTRAINT "classes_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "google_deletions" ADD CONSTRAINT "google_deletions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "logs" ADD CONSTRAINT "logs_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "meetings" ADD CONSTRAINT "meetings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "students" ADD CONSTRAINT "students_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
END IF;
END $$;
