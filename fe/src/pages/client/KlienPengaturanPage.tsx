import IconLabel from "../../components/shared/IconLabel";
import {
  SettingsPanel as Panel,
  PageHeader,
  SkeletonFormGrid,
  useToast,
} from "../../components/shared";
import { useAuth } from "../../features/auth/useAuth";
import { sicareApi } from "../../lib/sicareApi";
import {
  uploadProfilePhoto,
  deleteProfilePhoto,
  getPublicPhotoUrl,
  validatePhotoFile,
} from "../../lib/profilePhotoStorage";
import type { ProfileDto } from "../../types/api";
import { PasswordRuleList, PhoneE164Input } from "../../components/shared/AccountInputs";
import { toIndonesianE164 } from "../../lib/accountRules";
import { submitAccountPasswordChange } from "../../features/auth/accountPasswordChange";
import {
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Camera,
  IdCard,
  LockKeyhole,
  Phone,
  ShieldCheck,
  X,
  KeyRound,
  Save,
  UserRound,
} from "lucide-react";
import {
  EDUCATION_LEVELS,
  FACULTIES,
  RELIGIONS,
  getStudyPrograms,
  keepStudyProgram,
  withCurrentOption,
} from "../../constants/registerOptions";
import {
  validateClientProfile,
  type ClientProfile,
  type ClientProfileErrors as Errors,
} from "../../features/client/profile/profileValidation";
import {
  BIODATA_MAX_ADDRESS,
  EMPTY_CLIENT_BIODATA,
  GENDER_OPTIONS,
  fromClientBiodataDto,
  todayIsoDate,
  toClientBiodataPayload,
  validateClientBiodata,
  type ClientBiodataForm,
} from "../../features/client/profile/clientBiodata";

const INITIAL_PROFILE: ClientProfile = {
  phone: "",
};

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

/** Field biodata yang berubah dibanding data tersimpan (hanya itu yang dikirim). */
function changedBiodata(next: ClientBiodataForm, saved: ClientBiodataForm) {
  const nextPayload = toClientBiodataPayload(next);
  const savedPayload = toClientBiodataPayload(saved);
  return Object.fromEntries(
    Object.entries(nextPayload).filter(([key, value]) => savedPayload[key as keyof typeof savedPayload] !== value),
  ) as ReturnType<typeof toClientBiodataPayload>;
}

export default function KlienPengaturanPage() {
  const { user, profile: authProfile, refreshProfile } = useAuth();
  const profileKey = `sicare_profile_photo_${authProfile?.id || "client"}`;

  const [saved, setSaved] = useState<ClientProfile>(() => ({ phone: authProfile?.phone_e164 || INITIAL_PROFILE.phone }));
  const [profile, setProfile] = useState<ClientProfile>(() => ({ phone: authProfile?.phone_e164 || INITIAL_PROFILE.phone }));
  const [savedBiodata, setSavedBiodata] = useState<ClientBiodataForm>(() => clone(EMPTY_CLIENT_BIODATA));
  const [biodata, setBiodata] = useState<ClientBiodataForm>(() => clone(EMPTY_CLIENT_BIODATA));
  // Bila biodata gagal dimuat, form dikunci agar penyimpanan tidak menimpa data server dengan nilai kosong.
  const [biodataLoadError, setBiodataLoadError] = useState("");

  const authAvatar = (authProfile as Record<string, unknown> | null)?.avatar_url;
  const initialPhoto: string | null = typeof authAvatar === "string" ? authAvatar : null;

  const [photo, setPhoto] = useState<string | null>(initialPhoto);
  const [savedPhoto, setSavedPhoto] = useState<string | null>(initialPhoto);

  const [serverProfile, setServerProfile] = useState<ProfileDto | null>(null);
  const [saving, setSaving] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const toast = useToast();
  const [photoError, setPhotoError] = useState("");

  // Cropper states
  const [cropSource, setCropSource] = useState<string | null>(null);
  const [cropDimensions, setCropDimensions] = useState({ width: 0, height: 0 });
  const [cropZoom, setCropZoom] = useState(1);
  const [cropX, setCropX] = useState(50);
  const [cropY, setCropY] = useState(50);
  const cropImageRef = useRef<HTMLImageElement>(null);
  const cropDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startCropX: number;
    startCropY: number;
  } | null>(null);

  // Password change states
  const [pwdCurrent, setPwdCurrent] = useState("");
  const [pwdNext, setPwdNext] = useState("");
  const [pwdConfirm, setPwdConfirm] = useState("");
  const [pwdSaving, setPwdSaving] = useState(false);

  const photoInput = useRef<HTMLInputElement>(null);

  const profileDirty = JSON.stringify(profile) !== JSON.stringify(saved);
  const biodataDirty = !biodataLoadError && JSON.stringify(biodata) !== JSON.stringify(savedBiodata);
  const dirty = profileDirty || biodataDirty || photo !== savedPhoto;

  const profileErrors = useMemo<Errors>(() => validateClientProfile(profile), [profile]);
  const biodataErrors = useMemo(() => validateClientBiodata(biodata), [biodata]);
  const errors = useMemo(() => ({ ...profileErrors, ...biodataErrors }), [profileErrors, biodataErrors]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const profileRequest = sicareApi
      .getProfile()
      .then((data) => {
        if (!active) return;
        setServerProfile(data);
        const next: ClientProfile = {
          phone: data.phone_e164 || INITIAL_PROFILE.phone,
        };
        setSaved(clone(next));
        setProfile(clone(next));
        if (data.avatar_url) {
          setPhoto(data.avatar_url);
          setSavedPhoto(data.avatar_url);
        }
      })
      .catch(() => {
        // Fallback to auth profile
      });
    const biodataRequest = sicareApi
      .getBiodata()
      .then((data) => {
        if (!active) return;
        const next = fromClientBiodataDto(data);
        setSavedBiodata(clone(next));
        setBiodata(clone(next));
        setBiodataLoadError("");
      })
      .catch((err) => {
        if (!active) return;
        setBiodataLoadError(
          err instanceof Error ? err.message : "Biodata belum dapat dimuat dari server.",
        );
      });

    void Promise.all([profileRequest, biodataRequest]).finally(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (cropSource) URL.revokeObjectURL(cropSource);
    };
  }, [cropSource]);

  function update<K extends keyof ClientProfile>(
    key: K,
    value: ClientProfile[K],
  ) {
    setProfile((prev) => ({ ...prev, [key]: value }));
  }

  function updateBiodata<K extends keyof ClientBiodataForm>(
    key: K,
    value: ClientBiodataForm[K],
  ) {
    setBiodata((prev) => ({ ...prev, [key]: value }));
  }

  function closeCropper() {
    if (cropSource) URL.revokeObjectURL(cropSource);
    setCropSource(null);
    setCropDimensions({ width: 0, height: 0 });
    setCropZoom(1);
    setCropX(50);
    setCropY(50);
    cropDragRef.current = null;
  }

  function handlePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const validation = validatePhotoFile(file);
    if (!validation.valid) {
      setPhotoError(validation.error || "Berkas foto tidak valid.");
      return;
    }

    const source = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      if (cropSource) URL.revokeObjectURL(cropSource);
      setCropDimensions({
        width: image.naturalWidth,
        height: image.naturalHeight,
      });
      setCropZoom(1);
      setCropX(50);
      setCropY(50);
      setCropSource(source);
      setPhotoError("");
    };

    image.onerror = () => {
      URL.revokeObjectURL(source);
      setPhotoError("Foto tidak bisa dibaca. Coba file lain.");
    };

    image.src = source;
  }

  function handleCropPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!cropDimensions.width || !cropDimensions.height) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    cropDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startCropX: cropX,
      startCropY: cropY,
    };
  }

  function handleCropPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = cropDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const stageSize = 280;
    const scale = Math.min(
      stageSize / cropDimensions.width,
      stageSize / cropDimensions.height,
    );
    const displayWidth = cropDimensions.width * scale;
    const displayHeight = cropDimensions.height * scale;
    const frameSide = Math.min(displayWidth, displayHeight) / cropZoom;
    const maxX = Math.max(0, displayWidth - frameSide);
    const maxY = Math.max(0, displayHeight - frameSide);
    const nextX =
      maxX > 0
        ? drag.startCropX + ((event.clientX - drag.startX) / maxX) * 100
        : 0;
    const nextY =
      maxY > 0
        ? drag.startCropY + ((event.clientY - drag.startY) / maxY) * 100
        : 0;

    setCropX(Math.max(0, Math.min(100, nextX)));
    setCropY(Math.max(0, Math.min(100, nextY)));
  }

  function handleCropPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (cropDragRef.current?.pointerId === event.pointerId) {
      cropDragRef.current = null;
    }
  }

  function applyCrop() {
    const image = cropImageRef.current;
    if (!image || !cropDimensions.width || !cropDimensions.height) return;

    const { width, height } = cropDimensions;
    const cropSide = Math.min(width, height) / cropZoom;
    const sx = (width - cropSide) * (cropX / 100);
    const sy = (height - cropSide) * (cropY / 100);
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const context = canvas.getContext("2d");

    if (!context) {
      setPhotoError("Foto tidak bisa diproses. Coba file lain.");
      closeCropper();
      return;
    }

    context.drawImage(image, sx, sy, cropSide, cropSide, 0, 0, 512, 512);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
    setPhoto(dataUrl);
    setPhotoError("");
    closeCropper();
  }

  async function saveChanges() {
    if (Object.keys(errors).length) {
      setShowErrors(true);
      toast.error("Periksa kembali isian yang ditandai.");
      return;
    }

    setSaving(true);
    try {
      // Setiap bagian disimpan berurutan; bagian yang sudah dikonfirmasi server langsung
      // ditandai tersimpan agar kegagalan bagian berikutnya tidak menyembunyikan hasilnya.
      if (profileDirty) {
        await sicareApi.updateProfile({
          phone_e164: toIndonesianE164(profile.phone) || null,
        });
        setSaved(clone(profile));
      }

      if (biodataDirty) {
        const patch = changedBiodata(biodata, savedBiodata);
        if (Object.keys(patch).length > 0) {
          try {
            const savedDto = await sicareApi.updateBiodata(patch);
            const next = fromClientBiodataDto(savedDto);
            setSavedBiodata(clone(next));
            setBiodata(clone(next));
          } catch (err) {
            throw new Error(
              `${profileDirty ? "Nomor telepon tersimpan, tetapi biodata" : "Biodata"} gagal disimpan: ${
                err instanceof Error ? err.message : "server tidak merespons."
              }`,
              { cause: err },
            );
          }
        } else {
          setSavedBiodata(clone(biodata));
        }
      }

      let nextPhotoPath = photo;
      if (photo !== savedPhoto) {
        if (photo && photo.startsWith("data:image/")) {
          const uploadResult = await uploadProfilePhoto(photo);
          nextPhotoPath = uploadResult.storage_path;
        } else if (!photo && savedPhoto) {
          await deleteProfilePhoto();
          nextPhotoPath = null;
        }

        try {
          localStorage.removeItem(profileKey);
          window.dispatchEvent(new Event("sicare:photo-updated"));
        } catch {
          // ignore
        }
      }

      await refreshProfile().catch(() => null);
      setSavedPhoto(nextPhotoPath);
      setPhoto(nextPhotoPath);
      setShowErrors(false);
      toast.success("Perubahan berhasil disimpan.");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan perubahan profil ke server.",
      );
    } finally {
      setSaving(false);
    }
  }

  function discardChanges() {
    setProfile(clone(saved));
    setBiodata(clone(savedBiodata));
    setPhoto(savedPhoto);
    setShowErrors(false);
    setPhotoError("");
  }

  async function changePassword() {
    if (pwdSaving) return;
    setPwdSaving(true);
    try {
      await submitAccountPasswordChange({
        current: pwdCurrent,
        next: pwdNext,
        confirm: pwdConfirm,
      });
      setPwdCurrent("");
      setPwdNext("");
      setPwdConfirm("");
      toast.success("Kata sandi akun berhasil diperbarui.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Kata sandi belum dapat diperbarui.",
      );
    } finally {
      setPwdSaving(false);
    }
  }

  const activeProfile = serverProfile ?? authProfile;
  const fullName =
    activeProfile?.full_name?.trim() || "Yusli Ngongano";
  const initials = fullName
    .split(/\s+/)
    .filter((w) => /[A-Za-z]/.test(w[0] ?? ""))
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "K";

  const nim = activeProfile?.identity_code?.trim() || "2210011045";
  const email = user?.email || "yusli@mhs.unikadelasalle.ac.id";
  const memberCategoryLabel =
    activeProfile?.member_category === "faculty_staff"
      ? "Dosen / Staf"
      : activeProfile?.member_category === "other"
        ? "Staff / Umum"
        : "Mahasiswa";

  const photoPreview = getPublicPhotoUrl(photo);

  return (
    <div className="pb-28 text-gray-800">
      <PageHeader
        title="Pengaturan"
        description="Kelola data pribadi, preferensi kontak, dan keamanan akunmu."
      />

      {/* Ringkasan akun (read-only) */}
      <section className="mt-6 flex flex-col gap-5 rounded-2xl border border-gray-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-gray-200 bg-primary text-base font-bold text-white shadow-xs">
            {photoPreview ? (
              <img
                src={photoPreview}
                alt="Foto profil klien"
                className="h-full w-full object-cover"
              />
            ) : (
              <span>{initials}</span>
            )}
            <button
              type="button"
              onClick={() => photoInput.current?.click()}
              aria-label="Ubah foto profil"
              className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition hover:opacity-100"
            >
              <Camera className="h-5 w-5 text-white" />
            </button>
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-gray-900">{fullName}</p>
            <p className="text-xs text-gray-500">
              {memberCategoryLabel} · NIM {nim} · {email}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <LockKeyhole className="h-4 w-4" />
          Data akun dikelola admin
          <span className="ml-1 rounded-full bg-primary-soft px-2.5 py-1 font-semibold text-primary">
            Aktif
          </span>
        </div>
      </section>
      {photoError && (
        <p className="mt-2 text-xs font-medium text-red-600">{photoError}</p>
      )}

      {/* Hidden file input */}
      <input
        ref={photoInput}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handlePhoto}
      />

{loading ? (
        <SkeletonFormGrid className="mt-6 flex flex-col gap-4 sm:gap-5 lg:gap-6" />
      ) : (
      <div className="mt-6 flex flex-col gap-4 sm:gap-5 lg:gap-6">
        {/* Data pribadi dan akademik (read-only) */}
        <Panel
          icon={<IdCard className="h-5 w-5" />}
          title="Data Pribadi & Akademik"
          description="Data registrasi dan informasi akademik sesuai data kampus. Hubungi admin jika ada data yang perlu diubah."
        >
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ReadonlyField label="Nama lengkap" value={fullName} />
            <ReadonlyField label="NIM / NIP" value={nim} />
            <ReadonlyField label="Kategori anggota" value={memberCategoryLabel} />
            <ReadonlyField label="Status akun" value="Aktif" />
            <ReadonlyField label="Email kampus" value={email} wide />
          </dl>
        </Panel>

        {/* Kontak & data yang bisa diubah */}
        <Panel
          icon={<Phone className="h-5 w-5" />}
          title="Kontak"
          forceOpen={showErrors && Object.keys(profileErrors).length > 0}
          description="Informasi ini dipakai untuk koordinasi jadwal sesi dengan konselor."
        >
          <div className="flex flex-col gap-5">
            <Field
              label="Nomor telepon (WhatsApp)"
              required
              error={showErrors ? errors.phone : ""}
            >
              <PhoneE164Input
                value={profile.phone}
                invalid={Boolean(showErrors && errors.phone)}
                onChange={(e164) => update("phone", e164)}
              />
              <p className="mt-1.5 text-[11px] text-gray-400">
                Semua klien menerima konfirmasi permintaan konseling dan pengingat jadwal konseling via
                WhatsApp ke nomor ini.
              </p>
            </Field>
          </div>
        </Panel>

        {/* Biodata untuk prefill informed consent */}
        <Panel
          icon={<UserRound className="h-5 w-5" />}
          title="Biodata"
          forceOpen={showErrors && Object.keys(biodataErrors).length > 0}
          description="Dipakai untuk mengisi otomatis formulir informed consent saat kamu mengajukan konseling. Kamu tetap bisa memeriksanya sebelum menandatangani."
        >
          {biodataLoadError ? (
            <p role="alert" className="rounded-xl bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">
              Biodata belum dapat dimuat ({biodataLoadError}). Muat ulang halaman untuk mencoba lagi; biodata tidak dapat diubah sampai data server berhasil dimuat.
            </p>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Jenis kelamin">
                  <select
                    className={inputClass}
                    value={biodata.gender}
                    onChange={(e) => updateBiodata("gender", e.target.value as ClientBiodataForm["gender"])}
                  >
                    <option value="">Pilih jenis kelamin</option>
                    {GENDER_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Agama" error={showErrors ? biodataErrors.religion : ""}>
                  <select
                    className={inputClass}
                    value={biodata.religion}
                    onChange={(e) => updateBiodata("religion", e.target.value)}
                  >
                    <option value="">Pilih agama</option>
                    {withCurrentOption(RELIGIONS, biodata.religion).map((religion) => (
                      <option key={religion} value={religion}>
                        {religion}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Tempat lahir" error={showErrors ? biodataErrors.birthplace : ""}>
                  <input
                    className={inputClass}
                    type="text"
                    maxLength={100}
                    value={biodata.birthplace}
                    onChange={(e) => updateBiodata("birthplace", e.target.value)}
                  />
                </Field>
                <Field label="Tanggal lahir" error={showErrors ? biodataErrors.date_of_birth : ""}>
                  <input
                    className={inputClass}
                    type="date"
                    min="1900-01-01"
                    max={todayIsoDate()}
                    value={biodata.date_of_birth}
                    onChange={(e) => updateBiodata("date_of_birth", e.target.value)}
                  />
                </Field>
                <Field label="Fakultas" error={showErrors ? biodataErrors.faculty : ""}>
                  <select
                    className={inputClass}
                    value={biodata.faculty}
                    onChange={(e) =>
                      setBiodata((prev) => ({
                        ...prev,
                        faculty: e.target.value,
                        study_program: keepStudyProgram(e.target.value, prev.study_program),
                      }))
                    }
                  >
                    <option value="">Pilih fakultas</option>
                    {withCurrentOption(FACULTIES, biodata.faculty).map((faculty) => (
                      <option key={faculty} value={faculty}>
                        {faculty}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Program studi" error={showErrors ? biodataErrors.study_program : ""}>
                  <select
                    className={inputClass}
                    value={biodata.study_program}
                    disabled={!biodata.faculty}
                    title={biodata.faculty ? undefined : "Pilih fakultas terlebih dahulu."}
                    onChange={(e) => updateBiodata("study_program", e.target.value)}
                  >
                    <option value="">{biodata.faculty ? "Pilih program studi" : "Pilih fakultas terlebih dahulu"}</option>
                    {withCurrentOption(getStudyPrograms(biodata.faculty), biodata.study_program).map((program) => (
                      <option key={program} value={program}>
                        {program}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Pendidikan terakhir" error={showErrors ? biodataErrors.education : ""}>
                  <select
                    className={inputClass}
                    value={biodata.education}
                    onChange={(e) => updateBiodata("education", e.target.value)}
                  >
                    <option value="">Pilih pendidikan terakhir</option>
                    {biodata.education && !(EDUCATION_LEVELS as readonly string[]).includes(biodata.education) && (
                      <option value={biodata.education}>{biodata.education}</option>
                    )}
                    {EDUCATION_LEVELS.map((level) => (
                      <option key={level} value={level}>
                        {level}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label="Alamat rumah" error={showErrors ? biodataErrors.address : ""}>
                <textarea
                  rows={2}
                  maxLength={BIODATA_MAX_ADDRESS}
                  className={inputClass}
                  value={biodata.address}
                  onChange={(e) => updateBiodata("address", e.target.value)}
                />
                <p className="mt-1 text-right text-xs text-gray-500">
                  {biodata.address.length}/{BIODATA_MAX_ADDRESS}
                </p>
              </Field>
            </div>
          )}
        </Panel>

        {/* Ubah kata sandi */}
        <Panel
          icon={<LockKeyhole className="h-5 w-5" />}
          title="Ubah Kata Sandi"
          description="Gunakan kata sandi yang kuat untuk menjaga keamanan akunmu."
        >
          <div className="flex flex-col gap-4">
            <Field label="Kata sandi saat ini" required>
              <input
                className={inputClass}
                type="password"
                autoComplete="current-password"
                value={pwdCurrent}
                disabled={pwdSaving}
                onChange={(e) => setPwdCurrent(e.target.value)}
              />
            </Field>
            <Field label="Kata sandi baru" required>
              <input
                className={inputClass}
                type="password"
                autoComplete="new-password"
                value={pwdNext}
                disabled={pwdSaving}
                onChange={(e) => setPwdNext(e.target.value)}
              />
              <PasswordRuleList password={pwdNext} className="mt-2" />
            </Field>
            <Field label="Ulangi kata sandi baru" required>
              <input
                className={inputClass}
                type="password"
                autoComplete="new-password"
                value={pwdConfirm}
                disabled={pwdSaving}
                onChange={(e) => setPwdConfirm(e.target.value)}
              />
            </Field>
          </div>
          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={changePassword}
              disabled={pwdSaving}
              className="inline-flex items-center justify-center rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50 sm:w-auto"
            >
              <IconLabel icon={KeyRound}>{pwdSaving ? "Memproses..." : "Ubah kata sandi"}</IconLabel>
            </button>
          </div>
        </Panel>

        {/* Privasi & Keamanan Data */}
        <Panel
          icon={<ShieldCheck className="h-5 w-5" />}
          title="Privasi & Perlindungan Data"
          description="Informasi mengenai perlindungan kerahasiaan sesi konseling Anda."
        >
          <div className="space-y-3 text-xs leading-relaxed text-gray-600">
            <p>
              Seluruh rekam konseling dan lembar persetujuan (informed consent) Anda dilindungi dengan standar kerahasiaan konseling universitas.
            </p>
            <p>
              Konselor hanya dapat mengakses catatan konseling Anda selama sesi aktif berlangsung atau melalui autentikasi riwayat terproteksi.
            </p>
          </div>
        </Panel>
      </div>
      )}

      {/* Modal Pemotong Foto */}
      {cropSource && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  Sesuaikan Foto Profil
                </h3>
                <p className="text-xs text-gray-500">
                  Geser dan atur perbesaran bingkai foto.
                </p>
              </div>
              <button
                type="button"
                onClick={closeCropper}
                className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex justify-center">
              {cropDimensions.width > 0 &&
                cropDimensions.height > 0 &&
                (() => {
                  const stageSize = 280;
                  const scale = Math.min(
                    stageSize / cropDimensions.width,
                    stageSize / cropDimensions.height,
                  );
                  const displayWidth = cropDimensions.width * scale;
                  const displayHeight = cropDimensions.height * scale;
                  const frameSide =
                    Math.min(displayWidth, displayHeight) / cropZoom;
                  const frameLeft =
                    (displayWidth - frameSide) * (cropX / 100);
                  const frameTop =
                    (displayHeight - frameSide) * (cropY / 100);

                  return (
                    <div
                      style={{ width: displayWidth, height: displayHeight }}
                      className="relative select-none overflow-hidden rounded-xl border border-gray-300 bg-black/10"
                    >
                      <img
                        ref={cropImageRef}
                        src={cropSource}
                        alt="Pratinjau crop"
                        style={{ width: displayWidth, height: displayHeight }}
                        className="pointer-events-none block object-contain"
                      />
                      <div
                        tabIndex={0}
                        onPointerDown={handleCropPointerDown}
                        onPointerMove={handleCropPointerMove}
                        onPointerUp={handleCropPointerUp}
                        onPointerCancel={handleCropPointerUp}
                        className="absolute cursor-move touch-none rounded-sm border-2 border-white shadow-[0_0_0_999px_rgba(0,0,0,0.48)] outline-none focus-visible:ring-2 focus-visible:ring-[#36c08f]"
                        style={{
                          left: frameLeft,
                          top: frameTop,
                          width: frameSide,
                          height: frameSide,
                        }}
                      >
                        <span className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                          {Array.from({ length: 9 }).map((_, idx) => (
                            <span
                              key={idx}
                              className={`${idx % 3 !== 2 ? "border-r border-white/50" : ""} ${idx < 6 ? "border-b border-white/50" : ""}`}
                            />
                          ))}
                        </span>
                        <span className="pointer-events-none absolute -bottom-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-medium text-white">
                          Geser bingkai
                        </span>
                      </div>
                    </div>
                  );
                })()}
            </div>

            <div className="mt-5 space-y-4">
              <label className="block">
                <span className="mb-2 flex items-center justify-between text-sm font-medium text-gray-700">
                  <span>Ukuran bingkai / zoom</span>
                  <span>{cropZoom.toFixed(1)}×</span>
                </span>
                <input
                  type="range"
                  min="1"
                  max="3"
                  step="0.1"
                  value={cropZoom}
                  onChange={(e) => setCropZoom(Number(e.target.value))}
                  className="w-full accent-primary"
                />
              </label>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeCropper}
                className="inline-flex items-center justify-center rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                <IconLabel icon={X}>Batal</IconLabel>
              </button>
              <button
                type="button"
                onClick={applyCrop}
                className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark"
              >
                Gunakan foto
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Save Bar */}
      {dirty && (
        <div className="fixed inset-x-0 bottom-4 z-20 px-4 lg:left-64">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 rounded-2xl border border-gray-200 bg-white/95 p-4 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-semibold">
              Ada perubahan yang belum disimpan.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={discardChanges}
                className="inline-flex flex-1 items-center justify-center rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 sm:flex-none disabled:opacity-50"
              >
                <IconLabel icon={X}>Batalkan</IconLabel>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void saveChanges()}
                className="inline-flex flex-1 items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark sm:flex-none disabled:opacity-50"
              >
                <IconLabel icon={Save}>{saving ? "Menyimpan..." : "Simpan perubahan"}</IconLabel>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

const inputClass =
  "w-full min-w-0 rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-800 outline-none placeholder:text-gray-500 focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:cursor-not-allowed disabled:bg-gray-100";

function Field({
  label,
  required = false,
  error,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
      {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
    </div>
  );
}

function ReadonlyField({
  label,
  value,
  wide = false,
}: {
  label: string;
  value: string;
  wide?: boolean;
}) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <dt className="text-xs font-medium text-gray-500">{label}</dt>
      <dd className="mt-1 rounded-xl bg-gray-50 px-3.5 py-2.5 text-sm text-gray-800">
        {value}
      </dd>
    </div>
  );
}
