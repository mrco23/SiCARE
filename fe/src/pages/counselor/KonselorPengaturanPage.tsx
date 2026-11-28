import IconLabel from "../../components/shared/IconLabel";
import {
  PageContainer,
  PageHeader,
  SkeletonFormGrid,
  useToast,
} from "../../components/shared";
import { SettingsField as Field, SettingsPanel as Panel } from "../../components/counselor/settings/SettingsPrimitives";
import { useAuth } from "../../features/auth/useAuth";
import { counselorApi } from "../../lib/counselorApi";
import { sicareApi } from "../../lib/sicareApi";
import { PasswordRuleList, PhoneE164Input } from "../../components/shared/AccountInputs";
import { toIndonesianE164 } from "../../lib/accountRules";
import { submitAccountPasswordChange } from "../../features/auth/accountPasswordChange";
import {
  uploadProfilePhoto,
  deleteProfilePhoto,
  getPublicPhotoUrl,
  validatePhotoFile,
} from "../../lib/profilePhotoStorage";
import { getInitials } from "../../lib/avatarUtils";
import {
  cloneCounselorProfile as clone,
  MAX_COUNSELOR_BIO_LENGTH as MAX_BIO,
  MAX_COUNSELOR_TOPIC_LENGTH as MAX_TOPIC_LEN,
  MIN_ACCOUNT_PASSWORD_LENGTH as PASSWORD_MIN,
  validateCounselorProfile,
} from "../../features/counselor/profile/profileValidation";
import type {
  CounselorEducation as Education,
  CounselorProfile as Profile,
  CounselorProfileErrors as Errors,
} from "../../types/counselorProfile";
import type { CounselorEducationDto } from "../../types/api";
import {
  type ChangeEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  BadgeCheck,
  Camera,
  GraduationCap,
  LockKeyhole,
  Plus,
  Save,
  UserRound,
  X,
  Pencil,
  Trash2,
  KeyRound,
} from "lucide-react";

function toEducation(dto: CounselorEducationDto): Education {
  return {
    id: dto.id,
    school: dto.institution,
    major: dto.degree,
    year: String(dto.graduation_year),
  };
}

const sortEducations = (list: Education[]) =>
  [...list].sort((a, b) => Number(b.year) - Number(a.year));

const EMPTY_COUNSELOR_PROFILE: Profile = {
  photo: null,
  displayName: "",
  headline: "",
  bio: "",
  topics: [],
  experienceStartYear: String(new Date().getFullYear()),
  phone: "",
};

export default function KonselorPengaturanPage() {
  const currentYear = new Date().getFullYear();
  const { user, profile: authProfile, refreshProfile } = useAuth();
  const profileKey = `sicare_profile_photo_${authProfile?.id || "counselor"}`;

  const [saved, setSaved] = useState<Profile>(() => {
    const authAvatar = (authProfile as Record<string, unknown> | null)?.avatar_url || (authProfile as Record<string, unknown> | null)?.photo_path;
    const initialPhoto = typeof authAvatar === "string" ? authAvatar : null;
    return {
      ...EMPTY_COUNSELOR_PROFILE,
      photo: initialPhoto,
      displayName: authProfile?.full_name || "",
      experienceStartYear: String(currentYear),
    };
  });

  const [profile, setProfile] = useState<Profile>(() => clone(saved));
  const [historyPasswordConfigured, setHistoryPasswordConfigured] = useState<boolean>(false);
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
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

  // Topics & Education states
  const [topicInput, setTopicInput] = useState("");
  const [eduDraft, setEduDraft] = useState<Education | undefined>(undefined);
  const [eduError, setEduError] = useState("");
  // Riwayat pendidikan tersimpan langsung ke server per entri (tabel counselor_educations).
  const [educations, setEducations] = useState<Education[]>([]);
  const [educationsLoaded, setEducationsLoaded] = useState(false);
  const [savingEdu, setSavingEdu] = useState(false);
  const [confirmDeleteEduId, setConfirmDeleteEduId] = useState<string | null>(null);
  const [deletingEduId, setDeletingEduId] = useState<string | null>(null);

  // Password tab state
  const [passwordKind, setPasswordKind] = useState<"akun" | "riwayat">("akun");
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdCurrent, setPwdCurrent] = useState("");
  const [pwdNext, setPwdNext] = useState("");
  const [pwdConfirm, setPwdConfirm] = useState("");

  const photoInput = useRef<HTMLInputElement>(null);
  const dirty = JSON.stringify(profile) !== JSON.stringify(saved);
  const [loading, setLoading] = useState(true);
  const [license, setLicense] = useState({
    siap: "",
    sippSilp: "",
  });
  const [savedLicense, setSavedLicense] = useState(license);
  const [savingLicense, setSavingLicense] = useState(false);
  const [licenseError, setLicenseError] = useState("");

  const loadEducations = useCallback(async () => {
    try {
      const list = await counselorApi.listEducations();
      setEducations(sortEducations(list.map(toEducation)));
      setEducationsLoaded(true);
    } catch {
      setEducationsLoaded(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    counselorApi
      .listEducations()
      .then((list) => {
        if (!active) return;
        setEducations(sortEducations(list.map(toEducation)));
        setEducationsLoaded(true);
      })
      .catch(() => {
        if (active) setEducationsLoaded(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load from backend on mount
  useEffect(() => {
    let active = true;
    Promise.all([
      counselorApi.getProfile().catch(() => null),
      sicareApi.getProfile().catch(() => null),
      counselorApi.getHistoryPasswordStatus().catch(() => ({ configured: false })),
      counselorApi.getLicense().catch(() => null),
    ]).then(([couns, me, historyStatus, licenseData]) => {
      if (!active) return;
      const loadedLicense = {
        siap: licenseData?.siap_number ?? me?.siap_number ?? "",
        sippSilp: licenseData?.sipp_silp_number ?? me?.sipp_silp_number ?? "",
      };
      setLicense(loadedLicense);
      setSavedLicense(loadedLicense);
      if (historyStatus) {
        setHistoryPasswordConfigured(historyStatus.configured);
      }
      setSaved((prev) => {
        const next: Profile = {
          ...prev,
          displayName: couns?.public_name || me?.full_name || prev.displayName,
          headline: couns?.headline || prev.headline,
          bio: couns?.bio || prev.bio,
          topics: couns?.specialties && couns.specialties.length > 0 ? couns.specialties : prev.topics,
          experienceStartYear: couns?.years_experience
            ? String(currentYear - couns.years_experience)
            : prev.experienceStartYear,
          photo: couns?.photo_path || (me as Record<string, unknown> | null)?.avatar_url as string || prev.photo,
          phone: me?.phone_e164 || prev.phone,
        };
        setProfile(clone(next));
        return next;
      });
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [currentYear]);

  const licenseDirty =
    license.siap !== savedLicense.siap || license.sippSilp !== savedLicense.sippSilp;
  const licenseIncomplete = !savedLicense.siap.trim() || !savedLicense.sippSilp.trim();

  const errors = useMemo<Errors>(
    () => validateCounselorProfile(profile, currentYear),
    [profile, currentYear],
  );

  function update<K extends keyof Profile>(key: K, value: Profile[K]) {
    setProfile((prev) => ({ ...prev, [key]: value }));
  }

  function closeCropper() {
    if (cropSource) URL.revokeObjectURL(cropSource);
    setCropSource(null);
    setCropDimensions({ width: 0, height: 0 });
    setCropZoom(1);
    setCropX(50);
    setCropY(50);
  }

  async function handlePhoto(event: ChangeEvent<HTMLInputElement>) {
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

  function handleCropPointerDown(event: React.PointerEvent<HTMLDivElement>) {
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

  function handleCropPointerMove(event: React.PointerEvent<HTMLDivElement>) {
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

  function handleCropPointerUp(event: React.PointerEvent<HTMLDivElement>) {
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
    update("photo", dataUrl);
    setPhotoError("");
    closeCropper();
  }

  function handleDeletePhoto() {
    update("photo", null);
    toast.info("Foto profil ditandai untuk dihapus. Klik Simpan perubahan.");
  }

  function addTopic() {
    const raw = topicInput.trim();
    if (!raw) return;
    if (profile.topics.some((t) => t.toLowerCase() === raw.toLowerCase())) {
      toast.error("Topik tersebut sudah ada.");
      return;
    }
    update("topics", [...profile.topics, raw]);
    setTopicInput("");
  }

  function removeTopic(topic: string) {
    update(
      "topics",
      profile.topics.filter((t) => t !== topic),
    );
  }

  function openEduDraft(draft?: Education) {
    setEduDraft(
      draft ?? {
        id: "",
        school: "",
        major: "",
        year: String(currentYear),
      },
    );
    setEduError("");
  }

  async function saveEdu() {
    if (!eduDraft) return;
    if (!eduDraft.major.trim()) {
      setEduError("Gelar wajib diisi.");
      return;
    }
    if (!eduDraft.school.trim()) {
      setEduError("Nama perguruan tinggi wajib diisi.");
      return;
    }
    const y = Number(eduDraft.year);
    if (!y || y < 1950 || y > currentYear + 10) {
      setEduError(`Tahun kelulusan tidak valid (1950–${currentYear + 10}).`);
      return;
    }
    const input = {
      institution: eduDraft.school.trim(),
      degree: eduDraft.major.trim(),
      graduation_year: y,
    };
    setSavingEdu(true);
    setEduError("");
    try {
      const saved = eduDraft.id
        ? await counselorApi.updateEducation(eduDraft.id, input)
        : await counselorApi.createEducation(input);
      const next = toEducation(saved);
      setEducations((list) =>
        sortEducations(
          list.some((e) => e.id === next.id)
            ? list.map((e) => (e.id === next.id ? next : e))
            : [...list, next],
        ),
      );
      setEduDraft(undefined);
      toast.success(eduDraft.id ? "Riwayat pendidikan diperbarui." : "Riwayat pendidikan ditambahkan.");
    } catch (err) {
      setEduError(err instanceof Error ? err.message : "Riwayat pendidikan tidak dapat disimpan.");
    } finally {
      setSavingEdu(false);
    }
  }

  async function removeEdu(id: string) {
    setDeletingEduId(id);
    try {
      await counselorApi.deleteEducation(id);
      setEducations((list) => list.filter((e) => e.id !== id));
      setConfirmDeleteEduId(null);
      toast.success("Riwayat pendidikan dihapus.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Riwayat pendidikan tidak dapat dihapus.");
    } finally {
      setDeletingEduId(null);
    }
  }

  async function saveLicense() {
    const siap = license.siap.trim();
    const number = license.sippSilp.trim();
    if (!siap || !number) {
      setLicenseError("No. SIAP dan No. SIPP/SILP wajib diisi.");
      return;
    }
    if (![siap, number].every((value) => /^[A-Za-z0-9./_\- ]+$/.test(value))) {
      setLicenseError(
        "No. SIAP dan No. SIPP/SILP hanya boleh berisi huruf, angka, spasi, titik, garis miring, garis bawah, dan tanda hubung.",
      );
      return;
    }

    setSavingLicense(true);
    setLicenseError("");
    try {
      const updated = await counselorApi.updateLicense({
        siap_number: siap,
        sipp_silp_number: number,
      });
      const next = {
        siap: updated.siap_number ?? "",
        sippSilp: updated.sipp_silp_number ?? "",
      };
      setLicense(next);
      setSavedLicense(next);
      toast.success("Izin praktik berhasil diperbarui.");
    } catch (err) {
      setLicenseError(
        err instanceof Error ? err.message : "Izin praktik tidak dapat disimpan.",
      );
    } finally {
      setSavingLicense(false);
    }
  }

  async function saveChanges() {
    if (Object.keys(errors).length) {
      setShowErrors(true);
      toast.error("Periksa kembali isian yang ditandai.");
      return;
    }

    setSaving(true);
    try {
      const expYears = Math.max(
        0,
        currentYear - (Number(profile.experienceStartYear) || currentYear),
      );

      let nextPhotoPath = profile.photo;
      if (profile.photo !== saved.photo) {
        if (profile.photo && profile.photo.startsWith("data:image/")) {
          const uploadResult = await uploadProfilePhoto(profile.photo);
          nextPhotoPath = uploadResult.storage_path;
        } else if (!profile.photo && saved.photo) {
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

      // Update backend profile
      await Promise.all([
        counselorApi
          .updateProfile({
            public_name: profile.displayName.trim(),
            headline: profile.headline?.trim() || null,
            bio: profile.bio.trim() || null,
            specialties: profile.topics,
            years_experience: expYears,
            photo_path: nextPhotoPath,
          })
          .catch(() => null),
        sicareApi.updateProfile({
          full_name: profile.displayName.trim(),
          phone_e164: toIndonesianE164(profile.phone) || null,
        }),
      ]);

      await refreshProfile().catch(() => null);
      const nextSaved: Profile = {
        ...clone(profile),
        photo: nextPhotoPath,
      };
      setSaved(nextSaved);
      setProfile(nextSaved);
      setShowErrors(false);
      toast.success("Perubahan profil berhasil disimpan.");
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
    setShowErrors(false);
    setPhotoError("");
  }

  function switchPasswordKind(kind: "akun" | "riwayat") {
    setPasswordKind(kind);
    setPwdCurrent("");
    setPwdNext("");
    setPwdConfirm("");
  }

  async function changePassword() {
    if (pwdSaving) return;
    const minimumLength = passwordKind === "riwayat" ? 4 : PASSWORD_MIN;

    if (passwordKind === "riwayat" && !historyPasswordConfigured) {
      if (pwdNext.length < minimumLength) {
        toast.error(`Kata sandi riwayat baru minimal ${minimumLength} karakter.`);
        return;
      }
      if (pwdConfirm !== pwdNext) {
        toast.error("Konfirmasi kata sandi riwayat tidak sama.");
        return;
      }

      setPwdSaving(true);
      try {
        const res = await counselorApi.initHistoryPassword(pwdNext);
        if (res.success) {
          setHistoryPasswordConfigured(true);
          setPwdCurrent("");
          setPwdNext("");
          setPwdConfirm("");
          toast.success("Kata sandi riwayat konseling berhasil disimpan di database.");
        } else {
          toast.error(res.message || "Gagal mengatur kata sandi riwayat.");
        }
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : "Gagal mengatur kata sandi riwayat pada server.");
      } finally {
        setPwdSaving(false);
      }
      return;
    }

    if (passwordKind === "akun") {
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
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : "Kata sandi akun belum dapat diperbarui.");
      } finally {
        setPwdSaving(false);
      }
      return;
    }

    const issues = [
      !pwdCurrent ? "Masukkan kata sandi saat ini." : "",
      pwdNext.length < minimumLength
        ? `Kata sandi baru minimal ${minimumLength} karakter.`
        : "",
      pwdConfirm !== pwdNext ? "Konfirmasi kata sandi tidak sama." : "",
    ].filter(Boolean);
    if (issues.length) {
      toast.error(issues.join(" "));
      return;
    }

    setPwdSaving(true);
    try {
      const res = await counselorApi.changeHistoryPassword({
        current_password: pwdCurrent,
        new_password: pwdNext,
        confirm_password: pwdConfirm,
      });
      if (res.success) {
        setPwdCurrent("");
        setPwdNext("");
        setPwdConfirm("");
        toast.success("Kata sandi riwayat berhasil diperbarui di database.");
      } else {
        toast.error(res.message || "Kata sandi riwayat saat ini salah.");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Perubahan kata sandi riwayat gagal pada server.");
    } finally {
      setPwdSaving(false);
    }
  }

  const validExperience =
    /^\d{4}$/.test(profile.experienceStartYear) &&
    Number(profile.experienceStartYear) >= 1950 &&
    Number(profile.experienceStartYear) <= currentYear;

  const initials = getInitials(profile.displayName || "Konselor");
  const photoPreview = getPublicPhotoUrl(profile.photo);

  return (
    <PageContainer role="counselor" spacing="none">
      <PageHeader
        title="Pengaturan"
        description="Kelola profil publik, keahlian, dan preferensi layananmu. Perubahan profil akan tampil di direktori konselor."
      />

      {/* Top Banner Akun */}
      <section className="mt-6 flex flex-col gap-5 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:p-6">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-gray-200 bg-[#f3faf5] text-primary shadow-xs">
            {photoPreview ? (
              <img
                src={photoPreview}
                alt="Foto profil konselor"
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="font-bold text-white bg-primary h-full w-full flex items-center justify-center text-base">
                {initials}
              </span>
            )}
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-gray-900">{profile.displayName}</p>
            <p className="text-xs text-gray-500">
              Konselor · {authProfile?.identity_code ? `NIP ${authProfile.identity_code}` : "SiCARE LMI"} · {user?.email || "konselor@unikadelasalle.ac.id"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <LockKeyhole className="h-4 w-4" />
          Status akun
          <span className="ml-1 rounded-full bg-primary-soft px-2.5 py-1 font-semibold text-primary">
            Aktif
          </span>
        </div>
      </section>

      {/* Grid Pengaturan */}
{loading ? (
        <SkeletonFormGrid className="mt-6 flex flex-col gap-4 sm:gap-5 lg:gap-6" />
      ) : (
      <div className="mt-6 flex flex-col gap-4 sm:gap-5 lg:gap-6">
        {/* Panel Profil Akun: foto profil (kiri) dan profil publik (kanan) dalam satu panel. */}
        <Panel
          icon={<UserRound className="h-5 w-5" />}
          title="Profil Akun"
          forceOpen={showErrors && Object.keys(errors).length > 0}
          description="Foto dan informasi yang dilihat klien sebelum memilih konselor."
        >
          <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,15rem)_1fr] md:gap-8">
            {/* Kiri: foto profil */}
            <div className="flex flex-col items-center rounded-2xl bg-primary-tint p-5 text-center md:self-start">
              <div className="relative">
                <div className="rounded-full bg-linear-to-br from-brand-gold to-[#f6d98a] p-1">
                  <div className="flex h-36 w-36 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-white">
                    {photoPreview ? (
                      <img
                        src={photoPreview}
                        alt="Foto profil konselor"
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <UserRound className="h-14 w-14 text-gray-300" />
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  title="Ubah foto"
                  aria-label="Ubah foto profil"
                  onClick={() => photoInput.current?.click()}
                  className="absolute bottom-1 right-1 flex h-9 w-9 items-center justify-center rounded-full bg-primary text-white shadow-md ring-4 ring-white transition hover:bg-primary-dark"
                >
                  <Camera className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-4 text-sm font-semibold text-gray-900">Foto profil</p>
              <p className="mt-1 text-xs leading-relaxed text-gray-500">
                Ditampilkan bulat di direktori konselor dan navbar.
              </p>
              <input
                ref={photoInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handlePhoto}
              />
              <div className="mt-4 flex w-full flex-col gap-2">
                <button
                  type="button"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark"
                  onClick={() => photoInput.current?.click()}
                >
                  <Camera className="h-4 w-4" />
                  Unggah foto baru
                </button>
                {profile.photo && (
                  <button
                    type="button"
                    className="inline-flex items-center justify-center rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                    onClick={handleDeletePhoto}
                  >
                    <IconLabel icon={Trash2}>Hapus foto</IconLabel>
                  </button>
                )}
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-gray-400">
                JPG, PNG, atau WEBP · maks. 2 MB · dipotong 1:1
              </p>
              {photoError && <p className="mt-2 text-xs text-red-600">{photoError}</p>}
            </div>

            {/* Kanan: profil publik */}
            <div className="min-w-0">
              <div className="flex flex-col gap-5">
                <Field
                  label="Nama tampil & gelar"
                  required
                  error={showErrors ? errors.displayName : ""}
                >
                  <input
                    className="w-full min-w-0 rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-primary focus:ring-4 focus:ring-primary/15"
                    value={profile.displayName}
                    onChange={(e) => update("displayName", e.target.value)}
                    placeholder="Contoh: Giovanna Yudi, M.Psi"
                  />
                </Field>

                <Field
                  label="Nomor telepon (WhatsApp)"
                  required
                  error={showErrors ? errors.phone : ""}
                >
                  <PhoneE164Input
                    value={profile.phone}
                    disabled={saving}
                    invalid={Boolean(showErrors && errors.phone)}
                    onChange={(e164) => update("phone", e164)}
                  />
                  <p className="mt-1 text-[11px] text-gray-400">
                    Tidak ditampilkan ke klien. Dipakai untuk notifikasi WhatsApp permintaan konseling dan pengingat jadwal.
                  </p>
                </Field>

                <Field label="Headline profesi">
                  <input
                    className="w-full min-w-0 rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-primary focus:ring-4 focus:ring-primary/15"
                    value={profile.headline || ""}
                    onChange={(e) => update("headline", e.target.value)}
                    placeholder="Contoh: Psikolog Klinis & Konselor Mahasiswa"
                  />
                </Field>

                <Field
                  label="Tahun mulai praktik"
                  required
                  error={showErrors ? errors.experience : ""}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="number"
                      min="1950"
                      max={currentYear}
                      className="w-36 rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-primary focus:ring-4 focus:ring-primary/15"
                      value={profile.experienceStartYear}
                      onChange={(e) => update("experienceStartYear", e.target.value)}
                      placeholder="Contoh: 2018"
                    />
                    <span className="text-xs text-gray-500">
                      {validExperience
                        ? `${currentYear - Number(profile.experienceStartYear)} tahun pengalaman`
                        : "Masukkan tahun 4 digit"}
                    </span>
                  </div>
                </Field>

                <Field
                  label="Topik keahlian"
                  required
                  error={showErrors ? errors.topics : ""}
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      {profile.topics.map((t) => (
                        <span
                          key={t}
                          className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-xs font-semibold text-gray-700"
                        >
                          {t}
                          <button
                            type="button"
                            onClick={() => removeTopic(t)}
                            className="rounded-full p-0.5 hover:bg-gray-200"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        value={topicInput}
                        maxLength={MAX_TOPIC_LEN}
                        onChange={(e) => setTopicInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addTopic();
                          }
                        }}
                        placeholder="Tambah topik (mis. Manajemen Stres)"
                        className="w-full min-w-0 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-xs text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-primary focus:ring-2 focus:ring-primary/15"
                      />
                      <button
                        type="button"
                        onClick={addTopic}
                        className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                      >
                        <IconLabel icon={Plus}>Tambah</IconLabel>
                      </button>
                    </div>
                  </div>
                </Field>

                <Field
                  label="Bio ringkas"
                  error={showErrors ? errors.bio : ""}
                >
                  <div className="relative">
                    <textarea
                      rows={3}
                      maxLength={MAX_BIO}
                      value={profile.bio}
                      onChange={(e) => update("bio", e.target.value)}
                      placeholder="Tuliskan pendekatan konseling dan fokus layanan Anda."
                      className="w-full min-w-0 rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-primary focus:ring-4 focus:ring-primary/15"
                    />
                    <span className="mt-1 block text-right text-xs text-gray-400">
                      {profile.bio.length}/{MAX_BIO}
                    </span>
                  </div>
                </Field>
              </div>
            </div>
          </div>
        </Panel>

        {/* Panel Riwayat Pendidikan */}
        <Panel
          icon={<GraduationCap className="h-5 w-5" />}
          title="Riwayat Pendidikan"
          description="Pendidikan formal yang mendukung kredensial profesional Anda."
          action={
            <button
              type="button"
              onClick={() => openEduDraft()}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah
            </button>
          }
        >
          <div className="space-y-3">
            {educations.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-xl border border-gray-100 bg-gray-50/70 p-3 text-xs"
              >
                <div>
                  <p className="font-bold text-gray-900">
                    {item.major}
                  </p>
                  <p className="text-gray-500">
                    {item.school} ({item.year})
                  </p>
                </div>
                {confirmDeleteEduId === item.id ? (
                  <div className="flex items-center gap-1.5">
                    <span className="text-gray-600">Hapus?</span>
                    <button
                      type="button"
                      disabled={deletingEduId === item.id}
                      onClick={() => void removeEdu(item.id)}
                      className="rounded-lg bg-red-600 px-2 py-1 font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      {deletingEduId === item.id ? "Menghapus..." : "Ya"}
                    </button>
                    <button
                      type="button"
                      disabled={deletingEduId === item.id}
                      onClick={() => setConfirmDeleteEduId(null)}
                      className="rounded-lg border border-gray-300 px-2 py-1 font-semibold text-gray-700 hover:bg-white disabled:opacity-50"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Ubah riwayat pendidikan"
                      onClick={() => openEduDraft(item)}
                      className="rounded-lg p-1 text-gray-400 hover:text-gray-700"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Hapus riwayat pendidikan"
                      onClick={() => setConfirmDeleteEduId(item.id)}
                      className="rounded-lg p-1 text-gray-400 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}

            {educationsLoaded && educations.length === 0 && (
              <p className="text-xs text-gray-400">
                Belum ada riwayat pendidikan yang ditambahkan.
              </p>
            )}
            {!educationsLoaded && !loading && (
              <div role="alert" className="flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                <span>Riwayat pendidikan tidak dapat dimuat.</span>
                <button
                  type="button"
                  onClick={() => void loadEducations()}
                  className="font-semibold underline"
                >
                  Coba lagi
                </button>
              </div>
            )}
          </div>
        </Panel>

        {/* Panel Keamanan & Kata Sandi */}
        <Panel
          icon={<LockKeyhole className="h-5 w-5" />}
          title="Keamanan & Kata Sandi"
          description="Kelola kata sandi akun SiCARE atau kata sandi proteksi riwayat konseling."
        >
          <div className="space-y-4">
            <div className="flex rounded-xl border border-gray-200 bg-gray-50 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => switchPasswordKind("akun")}
                className={`flex-1 rounded-lg py-1.5 transition ${
                  passwordKind === "akun"
                    ? "bg-white text-gray-900 shadow-xs"
                    : "text-gray-500 hover:text-gray-900"
                }`}
              >
                Kata Sandi Akun
              </button>
              <button
                type="button"
                onClick={() => switchPasswordKind("riwayat")}
                className={`flex-1 rounded-lg py-1.5 transition ${
                  passwordKind === "riwayat"
                    ? "bg-white text-gray-900 shadow-xs"
                    : "text-gray-500 hover:text-gray-900"
                }`}
              >
                Sandi Riwayat (PIN)
              </button>
            </div>

            <p className="text-xs text-gray-500">
              {passwordKind === "akun"
                ? "Kata sandi yang digunakan saat login ke aplikasi SiCARE."
                : historyPasswordConfigured
                ? "PIN khusus tersimpan di database untuk membuka akses halaman riwayat dan catatan rekam medis konseling."
                : "PIN khusus minimal 4 karakter untuk melindungi rekam medis konseling. Belum dikonfigurasi di database."}
            </p>

            <div className="space-y-3">
              {(passwordKind === "akun" || historyPasswordConfigured) && (
                <Field
                  label={passwordKind === "akun" ? "Kata sandi akun saat ini" : "PIN riwayat saat ini"}
                  required
                >
                  <input
                    type="password"
                    value={pwdCurrent}
                    onChange={(e) => setPwdCurrent(e.target.value)}
                    placeholder={passwordKind === "riwayat" ? "Masukkan PIN riwayat saat ini" : "Masukkan kata sandi"}
                    className="w-full min-w-0 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm text-gray-800 outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15"
                  />
                </Field>
              )}

              <Field
                label={passwordKind === "akun" ? "Kata sandi baru" : historyPasswordConfigured ? "PIN riwayat baru" : "PIN riwayat baru (min. 4 karakter)"}
                required
              >
                <input
                  type="password"
                  value={pwdNext}
                  onChange={(e) => setPwdNext(e.target.value)}
                  placeholder={passwordKind === "riwayat" ? "Minimal 4 karakter" : "Buat kata sandi baru"}
                  className="w-full min-w-0 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm text-gray-800 outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15"
                />
                {passwordKind === "akun" && (
                  <PasswordRuleList password={pwdNext} className="mt-2" />
                )}
              </Field>

              <Field
                label={passwordKind === "akun" ? "Ulangi kata sandi baru" : "Ulangi PIN baru"}
                required
              >
                <input
                  type="password"
                  value={pwdConfirm}
                  onChange={(e) => setPwdConfirm(e.target.value)}
                  className="w-full min-w-0 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm text-gray-800 outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15"
                />
              </Field>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                disabled={pwdSaving}
                onClick={changePassword}
                className="inline-flex items-center justify-center rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
              >
                <IconLabel icon={KeyRound}>{pwdSaving
                  ? "Memproses..."
                  : passwordKind === "akun"
                  ? "Ubah kata sandi"
                  : historyPasswordConfigured
                  ? "Ubah PIN riwayat"
                  : "Simpan PIN riwayat"}</IconLabel>
              </button>
            </div>
          </div>
        </Panel>

        {/* Panel Izin Praktik: No. SIAP dan No. SIPP/SILP diisi sendiri oleh konselor */}
        <Panel
          icon={<BadgeCheck className="h-5 w-5" />}
          title="Izin Praktik"
          description="Isi No. SIAP dan No. SIPP/SILP Anda, lalu perbarui setiap izin diperpanjang."
        >
          <div className="space-y-4">
            {!loading && licenseIncomplete && (
              <p
                role="status"
                className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900"
              >
                Lengkapi No. SIAP dan No. SIPP/SILP Anda.
              </p>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="No. SIAP">
                <input
                  value={license.siap}
                  maxLength={80}
                  disabled={savingLicense}
                  onChange={(event) => {
                    setLicense({ ...license, siap: event.target.value });
                    setLicenseError("");
                  }}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
              </Field>
              <Field label="No. SIPP/SILP">
                <input
                  value={license.sippSilp}
                  maxLength={80}
                  disabled={savingLicense}
                  onChange={(event) => {
                    setLicense({ ...license, sippSilp: event.target.value });
                    setLicenseError("");
                  }}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
              </Field>
            </div>
            {licenseError && (
              <p role="alert" className="text-xs text-red-600">
                {licenseError}
              </p>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                disabled={savingLicense || !licenseDirty}
                onClick={() => void saveLicense()}
                className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark disabled:opacity-50"
              >
                <IconLabel icon={Save}>{savingLicense ? "Menyimpan..." : "Simpan izin praktik"}</IconLabel>
              </button>
            </div>
          </div>
        </Panel>
      </div>
      )}

      {/* Modal Tambah/Edit Riwayat Pendidikan */}
      {eduDraft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-gray-900">
              Riwayat Pendidikan
            </h3>
            <div className="mt-4 space-y-3">
              <Field label="Gelar" required>
                <input
                  value={eduDraft.major}
                  onChange={(e) =>
                    setEduDraft({ ...eduDraft, major: e.target.value })
                  }
                  placeholder="Contoh: Sarjana Psikologi"
                  className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm text-gray-800 outline-none focus:border-primary"
                />
              </Field>

              <Field label="Perguruan Tinggi" required>
                <input
                  value={eduDraft.school}
                  onChange={(e) =>
                    setEduDraft({ ...eduDraft, school: e.target.value })
                  }
                  placeholder="Contoh: Universitas Surabaya"
                  className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm text-gray-800 outline-none focus:border-primary"
                />
              </Field>

              <Field label="Tahun Kelulusan" required>
                <input
                  type="number"
                  value={eduDraft.year}
                  onChange={(e) =>
                    setEduDraft({ ...eduDraft, year: e.target.value })
                  }
                  className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm text-gray-800 outline-none focus:border-primary"
                />
              </Field>

              {eduError && (
                <p className="text-xs text-red-600">{eduError}</p>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEduDraft(undefined)}
                disabled={savingEdu}
                className="rounded-xl border border-gray-300 px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                <IconLabel icon={X}>Batal</IconLabel>
              </button>
              <button
                type="button"
                onClick={() => void saveEdu()}
                disabled={savingEdu}
                className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-dark disabled:opacity-50"
              >
                <IconLabel icon={Save}>{savingEdu ? "Menyimpan..." : "Simpan"}</IconLabel>
              </button>
            </div>
          </div>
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
              Ada perubahan profil yang belum disimpan.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={discardChanges}
                className="inline-flex flex-1 items-center justify-center rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50 sm:flex-none"
              >
                <IconLabel icon={X}>Batalkan</IconLabel>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void saveChanges()}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-50 sm:flex-none"
              >
                <Save className="h-4 w-4" />
                {saving ? "Menyimpan..." : "Simpan perubahan"}
              </button>
            </div>
          </div>
        </div>
      )}

    </PageContainer>
  );
}
