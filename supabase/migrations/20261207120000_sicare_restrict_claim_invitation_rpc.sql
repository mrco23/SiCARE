-- SiCARE: batasi RPC klaim undangan consent hanya untuk service_role (QA-15, 2026-12-07).
--
-- public.sicare_claim_consent_invitation(text, uuid) adalah SECURITY DEFINER dan menerima
-- p_claimer_user_id dari pemanggil tanpa membandingkannya dengan auth.uid(). Grant ke role
-- authenticated membuat siapa pun yang login dan memegang token undangan dapat memanggilnya
-- langsung lewat PostgREST: mengklaim undangan atas nama user lain atau menghabiskan undangan
-- tanpa melewati backend. Backend selalu memanggil RPC ini dengan client service role
-- (be/src/services/consent.service.js), jadi grant ke authenticated tidak dibutuhkan.
--
-- Hanya mengubah hak eksekusi. Isi fungsi, data, dan pemanggilan dari backend tidak berubah.
-- Idempoten: revoke/grant aman dijalankan ulang.

begin;

revoke all on function public.sicare_claim_consent_invitation(text, uuid) from public, anon, authenticated;
grant execute on function public.sicare_claim_consent_invitation(text, uuid) to service_role;

commit;
