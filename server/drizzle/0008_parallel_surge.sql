CREATE TABLE "ground_bookings" (
	"id" text PRIMARY KEY NOT NULL,
	"ground_name" text NOT NULL,
	"venue_id" text,
	"tournament_id" text,
	"date" text NOT NULL,
	"start_time" text NOT NULL,
	"end_time" text NOT NULL,
	"max_matches" integer,
	"type" text DEFAULT 'available' NOT NULL,
	"notes" text,
	"created_by" text,
	"created_at" text DEFAULT (CURRENT_TIMESTAMP::text) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tournament_fixtures" (
	"id" text PRIMARY KEY NOT NULL,
	"tournament_id" text NOT NULL,
	"home_team_id" text NOT NULL,
	"away_team_id" text NOT NULL,
	"round_label" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" text DEFAULT (CURRENT_TIMESTAMP::text) NOT NULL
);
--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "schedule_run_id" text;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "match_duration_minutes" integer DEFAULT 90 NOT NULL;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "slot_gap_minutes" integer DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "min_rest_days" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "ground_bookings" ADD CONSTRAINT "ground_bookings_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ground_bookings" ADD CONSTRAINT "ground_bookings_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ground_bookings" ADD CONSTRAINT "ground_bookings_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tournament_fixtures" ADD CONSTRAINT "tournament_fixtures_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tournament_fixtures" ADD CONSTRAINT "tournament_fixtures_home_team_id_teams_id_fk" FOREIGN KEY ("home_team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tournament_fixtures" ADD CONSTRAINT "tournament_fixtures_away_team_id_teams_id_fk" FOREIGN KEY ("away_team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_ground_bookings_date" ON "ground_bookings" USING btree ("date");--> statement-breakpoint
CREATE INDEX "idx_ground_bookings_ground_date" ON "ground_bookings" USING btree ("ground_name","date");--> statement-breakpoint
CREATE INDEX "idx_ground_bookings_tournament" ON "ground_bookings" USING btree ("tournament_id");--> statement-breakpoint
CREATE INDEX "idx_tournament_fixtures_tournament" ON "tournament_fixtures" USING btree ("tournament_id");