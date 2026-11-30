-- SiCARE: biodata akun klien (2026-11-29).
-- Satu baris per profil (1:1). Biodata diisi saat registrasi atau di halaman Pengaturan,
-- lalu dipakai backend untuk mengisi otomatis formulir informed consent milik akun itu sendiri.
-- Consent yang sudah ditandatangani tetap memakai identity_snapshot yang dibekukan; perubahan
-- biodata di sini tidak mengubah dokumen yang sudah ditandatangani.
-- Data sensitif: hanya backend (service_role) yang membaca/menulis. RLS aktif tanpa policy
-- sehingga anon/authenticated tidak dapat mengaksesnya langsung. Retensi dan penghapusan
-- mengikuti SOP LMI yang belum ditetapkan; baris ikut terhapus bila profil dihapus.
-- Jenis kelamin tetap disimpan di public.profiles.gender (kolom yang sudah ada).

begin;

create table if not exists public.client_profile_details (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  birthplace text,
  date_of_birth date,
  religion text,
  address text,
  faculty text,
  study_program text,
  education text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint client_profile_details_birthplace_length
    check (birthplace is null or char_length(btrim(birthplace)) between 2 and 100),
  constraint client_profile_details_date_of_birth_range
    check (date_of_birth is null or date_of_birth >= date '1900-01-01'),
  constraint client_profile_details_religion_length
    check (religion is null or char_length(btrim(religion)) between 1 and 50),
  constraint client_profile_details_address_length
    check (address is null or char_length(btrim(address)) between 1 and 300),
  constraint client_profile_details_faculty_length
    check (faculty is null or char_length(btrim(faculty)) between 2 and 100),
  constraint client_profile_details_study_program_length
    check (study_program is null or char_length(btrim(study_program)) between 2 and 100),
  constraint client_profile_details_education_length
    check (education is null or char_length(btrim(education)) between 1 and 100)
);

drop trigger if exists client_profile_details_set_updated_at on public.client_profile_details;
create trigger client_profile_details_set_updated_at before update on public.client_profile_details
for each row execute function public.set_updated_at();

alter table public.client_profile_details enable row level security;
revoke all on table public.client_profile_details from public, anon, authenticated;
grant select, insert, update, delete on table public.client_profile_details to service_role;

commit;
