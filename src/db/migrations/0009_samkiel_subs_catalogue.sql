ALTER TABLE "order_drafts" ADD COLUMN "product_key" text DEFAULT 'muse-30b' NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "product_key" text DEFAULT 'gemini-18m' NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "product_label" text DEFAULT 'Gemini Pro 18 months' NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "supplier_product_id" integer;