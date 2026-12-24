-- Nexum no longer ships made-up titles. Everything saved against one goes with it: the history,
-- ratings, list entries and watch parties cascade, and notifications only link by address.
DELETE FROM "notifications" WHERE "href" LIKE '/title/sample-%' OR "href" IN (SELECT '/party/' || p."code" FROM "parties" p JOIN "titles" t ON t."id" = p."title_id" WHERE t."source" = 'sample');--> statement-breakpoint
DELETE FROM "titles" WHERE "source" = 'sample';
