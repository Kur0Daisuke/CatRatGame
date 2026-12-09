CREATE TABLE "zen_marks" (
	"id" serial PRIMARY KEY,
	"marks" integer NOT NULL,
	"time_seconds" double precision NOT NULL,
	"cat_label" varchar(64) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
