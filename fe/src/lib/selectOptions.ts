import type { SelectMenuOption } from "../components/shared/SelectMenu";

/**
 * Ubah daftar teks menjadi opsi `SelectMenu` (nilai = label). Bila `placeholder` diisi,
 * opsi kosong (`""`) bergaya placeholder ditaruh paling atas, setara `<option value="">`.
 */
export function textOptions(values: readonly string[], placeholder?: string): SelectMenuOption[] {
  const options: SelectMenuOption[] = values.map((value) => ({ value, label: value }));
  return placeholder === undefined
    ? options
    : [{ value: "", label: placeholder, placeholder: true }, ...options];
}
