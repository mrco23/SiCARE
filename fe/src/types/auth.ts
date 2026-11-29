export interface LoginForm {
  identifier: string;
  password: string;
}

export type AppRole = "client" | "counselor" | "admin" | "head_lmi";
export type MemberCategory = "student" | "faculty_staff" | "other";

export interface AuthUser {
  id: string;
  email: string;
}

export interface AuthProfile {
  id: string;
  identity_code: string | null;
  full_name: string;
  app_role: AppRole;
  member_category: MemberCategory | null;
  account_status: "pending" | "active" | "disabled";
  phone_e164?: string | null;
  avatar_url?: string | null;
  photo_path?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface AuthMeResponse {
  user: AuthUser;
  profile: AuthProfile;
}

export interface AuthLoginResponse extends AuthMeResponse {
  session: {
    access_token: string;
    refresh_token: string;
  };
}

export interface AuthRegisterResponse {
  user: AuthUser | null;
  session: {
    access_token: string;
    refresh_token: string;
  } | null;
  email_confirmation_required: boolean;
  /** null: tidak ada biodata dikirim; false: akun dibuat tetapi biodata gagal disimpan. */
  biodata_saved?: boolean | null;
}

/** Biodata opsional saat registrasi; dipakai untuk mengisi otomatis informed consent. */
export interface RegisterBiodata {
  gender?: "male" | "female" | null;
  birthplace?: string | null;
  date_of_birth?: string | null;
  religion?: string | null;
  address?: string | null;
  faculty?: string | null;
  study_program?: string | null;
  education?: string | null;
}

export interface RegisterRequest {
  email: string;
  password: string;
  full_name: string;
  identity_code: string;
  member_category: MemberCategory;
  phone_e164: string;
  biodata?: RegisterBiodata;
}
