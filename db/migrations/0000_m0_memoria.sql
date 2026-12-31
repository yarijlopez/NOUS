CREATE TABLE "agents" (
	"id" uuid PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"display_name" text NOT NULL,
	"provider" text NOT NULL,
	"adapter_kind" text NOT NULL,
	"adapter_version" text,
	"identity_color" text NOT NULL,
	"identity_icon" text NOT NULL,
	"identity_label" text NOT NULL,
	"specialization" text,
	"enabled" boolean NOT NULL,
	"simulated" boolean DEFAULT false NOT NULL,
	"disabled_at" timestamp with time zone,
	"row_version" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "agents_slug_uq" UNIQUE("slug"),
	CONSTRAINT "agents_slug_format" CHECK ("agents"."slug" ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
	CONSTRAINT "agents_enabled_coherence" CHECK ("agents"."enabled" OR "agents"."disabled_at" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "projects" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"canonical_path" text NOT NULL,
	"path_key" text NOT NULL,
	"status" text NOT NULL,
	"registered_at" timestamp with time zone NOT NULL,
	"unregistered_at" timestamp with time zone,
	"git_root" text,
	"git_checked_at" timestamp with time zone,
	"row_version" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "projects_path_key_uq" UNIQUE("path_key"),
	CONSTRAINT "projects_name_length" CHECK (length("projects"."name") BETWEEN 1 AND 200),
	CONSTRAINT "projects_status" CHECK ("projects"."status" IN ('registrado','desregistrado')),
	CONSTRAINT "projects_unregistered_coherence" CHECK (("projects"."status" = 'desregistrado') = ("projects"."unregistered_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"id" uuid PRIMARY KEY NOT NULL,
	"scope" text NOT NULL,
	"project_id" uuid,
	"agent_id" uuid,
	"key" text NOT NULL,
	"value" jsonb NOT NULL,
	"schema_version" smallint NOT NULL,
	"updated_via" text NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "settings_scope_key_uq" UNIQUE NULLS NOT DISTINCT("scope","project_id","agent_id","key"),
	CONSTRAINT "settings_scope" CHECK ("settings"."scope" IN ('global','proyecto','agente','agente_proyecto')),
	CONSTRAINT "settings_scope_coherence" CHECK (("settings"."scope" = 'global' AND "settings"."project_id" IS NULL AND "settings"."agent_id" IS NULL)
        OR ("settings"."scope" = 'proyecto' AND "settings"."project_id" IS NOT NULL AND "settings"."agent_id" IS NULL)
        OR ("settings"."scope" = 'agente' AND "settings"."project_id" IS NULL AND "settings"."agent_id" IS NOT NULL)
        OR ("settings"."scope" = 'agente_proyecto' AND "settings"."project_id" IS NOT NULL AND "settings"."agent_id" IS NOT NULL)),
	CONSTRAINT "settings_updated_via" CHECK ("settings"."updated_via" IN ('usuaria_ipc','sistema','migracion'))
);
--> statement-breakpoint
ALTER TABLE "settings" ADD CONSTRAINT "settings_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "settings" ADD CONSTRAINT "settings_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "agents_identity_color_real_uq" ON "agents" USING btree ("identity_color") WHERE "agents"."enabled" AND NOT "agents"."simulated";--> statement-breakpoint
CREATE INDEX "projects_status_name_idx" ON "projects" USING btree ("status","name");--> statement-breakpoint
CREATE INDEX "settings_project_idx" ON "settings" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "settings_agent_idx" ON "settings" USING btree ("agent_id");