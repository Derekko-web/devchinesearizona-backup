-- Revert the corresponding application code at the same time. Published
-- listings, existing decisions and edit history remain intact.
drop function if exists public.review_directory_claim(uuid,uuid,uuid,text,text,jsonb);
