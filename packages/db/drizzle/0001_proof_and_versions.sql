ALTER TYPE "public"."task_status" ADD VALUE 'review' BEFORE 'complete';--> statement-breakpoint
CREATE TABLE "drafts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"task_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"markdown" text DEFAULT '' NOT NULL,
	"checks" jsonb,
	"score" real,
	"feedback" text,
	"request" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "research" jsonb;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "recalled" jsonb;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "learned" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "drafts" ADD CONSTRAINT "drafts_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "drafts_task_version_idx" ON "drafts" USING btree ("task_id","version");