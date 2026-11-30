-- SiCARE: ganti nama tabel biodata klien client_profile_details -> client_profile (2026-11-30).
-- Hanya penggantian nama. Data, kolom, RLS (aktif tanpa policy), grant service_role, dan
-- FK ke public.profiles ikut berpindah otomatis bersama tabel. Constraint, primary key, dan
-- trigger updated_at ikut diganti namanya agar konsisten dengan nama tabel baru.
-- Idempoten: tidak melakukan apa pun bila tabel sudah bernama client_profile.

begin;

do $$
begin
  if to_regclass('public.client_profile_details') is not null
     and to_regclass('public.client_profile') is null then
    alter table public.client_profile_details rename to client_profile;

    alter table public.client_profile rename constraint client_profile_details_pkey
      to client_profile_pkey;
    alter table public.client_profile rename constraint client_profile_details_profile_id_fkey
      to client_profile_profile_id_fkey;
    alter table public.client_profile rename constraint client_profile_details_birthplace_length
      to client_profile_birthplace_length;
    alter table public.client_profile rename constraint client_profile_details_date_of_birth_range
      to client_profile_date_of_birth_range;
    alter table public.client_profile rename constraint client_profile_details_religion_length
      to client_profile_religion_length;
    alter table public.client_profile rename constraint client_profile_details_address_length
      to client_profile_address_length;
    alter table public.client_profile rename constraint client_profile_details_faculty_length
      to client_profile_faculty_length;
    alter table public.client_profile rename constraint client_profile_details_study_program_length
      to client_profile_study_program_length;
    alter table public.client_profile rename constraint client_profile_details_education_length
      to client_profile_education_length;

    alter trigger client_profile_details_set_updated_at on public.client_profile
      rename to client_profile_set_updated_at;
  end if;
end
$$;

-- Tegaskan ulang batas akses (tidak berubah dari migrasi 20261129120000).
alter table public.client_profile enable row level security;
revoke all on table public.client_profile from public, anon, authenticated;
grant select, insert, update, delete on table public.client_profile to service_role;

commit;
