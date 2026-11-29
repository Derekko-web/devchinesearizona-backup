-- Profession per listing (issue #533), so the site can build pages such as
-- "Chinese-speaking dentists in Metro Phoenix". One value per listing, null
-- when the listing's own data does not make the profession certain.
alter table public.businesses
  add column if not exists profession text;

alter table public.businesses
  drop constraint if exists businesses_profession_check,
  add constraint businesses_profession_check check (
    profession is null or profession in (
      'physician',
      'dentist',
      'acupuncture',
      'mental-health',
      'attorney',
      'accountant',
      'insurance',
      'financial-advisor',
      'mortgage',
      'realtor',
      'language-school',
      'tutor',
      'contractor'
    )
  );

create index if not exists businesses_profession_idx
  on public.businesses (profession)
  where profession is not null;
