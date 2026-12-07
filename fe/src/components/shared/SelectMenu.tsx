import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

export type SelectMenuOption<T extends string = string> = {
  value: T;
  label: string;
  disabled?: boolean;
  /** Opsi kosong bergaya placeholder (mis. "Pilih agama"): teks pudar, tanpa tanda centang. */
  placeholder?: boolean;
};

export type SelectMenuProps<T extends string = string> = {
  value: string;
  options: readonly SelectMenuOption<T>[];
  onChange: (value: T) => void;
  /** Wajib diisi bila tidak ada `aria-labelledby` atau `<label htmlFor>`. */
  "aria-label"?: string;
  "aria-labelledby"?: string;
  id?: string;
  /** Teks saat `value` tidak cocok dengan pilihan mana pun. */
  placeholder?: string;
  disabled?: boolean;
  /**
   * Ikut validasi bawaan `<form>` seperti `<select required>`: submit ditahan selama
   * `value` kosong, fokus dipindah ke dropdown, dan pesan tampil di bawahnya.
   */
  required?: boolean;
  /** Nama field untuk `FormData`/submit form bawaan. */
  name?: string;
  title?: string;
  "aria-invalid"?: boolean;
  /** Gaya tombol pemicu (border, padding, warna, ukuran teks); menggantikan gaya bawaan. */
  className?: string;
  /** Kelas tambahan untuk panel daftar pilihan. */
  menuClassName?: string;
};

const REQUIRED_MESSAGE = "Pilih salah satu item dalam daftar.";
/** Lama `aria-invalid` + pesan pembaca layar bertahan setelah submit ditahan. */
const VALIDATION_VISIBLE_MS = 5000;
const MENU_MAX_HEIGHT = 288;
const MENU_MIN_ROOM = 96;
const MENU_OFFSET = 6;
const VIEWPORT_GAP = 8;

const DEFAULT_TRIGGER =
  "rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

/** Indeks pilihan aktif berikutnya ke arah `dir`, melewati pilihan nonaktif; -1 bila tidak ada. */
function stepEnabled<T extends string>(
  options: readonly SelectMenuOption<T>[],
  from: number,
  dir: 1 | -1,
) {
  for (let i = from + dir; i >= 0 && i < options.length; i += dir) {
    if (!options[i].disabled) return i;
  }
  return -1;
}

/**
 * Dropdown pengganti `<select>` bawaan browser. Daftar pilihan dirender lewat portal
 * (posisi `fixed`) agar tidak terpotong kontainer `overflow`, membalik ke atas bila ruang
 * di bawah tidak cukup, dan mengikuti pola ARIA combobox "select-only": panah atas/bawah,
 * Home/End, Enter/Spasi, Escape, Tab, dan ketik huruf awal untuk melompat.
 */
export default function SelectMenu<T extends string = string>({
  value,
  options,
  onChange,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
  id,
  placeholder,
  disabled = false,
  required = false,
  name,
  title,
  "aria-invalid": ariaInvalid,
  className,
  menuClassName = "",
}: SelectMenuProps<T>) {
  const baseId = useId();
  const listId = `${baseId}-list`;
  const errorId = `${baseId}-error`;
  const optionId = (index: number) => `${baseId}-opt-${index}`;

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const proxyRef = useRef<HTMLInputElement | null>(null);
  const typeaheadRef = useRef({ text: "", timer: 0 });
  const validationTimerRef = useRef(0);

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [validationMessage, setValidationMessage] = useState<string | null>(null);

  const selectedIndex = options.findIndex((option) => option.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined;
  const showsPlaceholder = !selected || Boolean(selected.placeholder);
  const hasFormProxy = required || name !== undefined;

  const hideValidation = () => {
    window.clearTimeout(validationTimerRef.current);
    setValidationMessage(null);
  };

  const openMenu = (preferred?: number) => {
    if (disabled) return;
    hideValidation();
    const fallback =
      selectedIndex >= 0 && !options[selectedIndex].disabled
        ? selectedIndex
        : stepEnabled(options, -1, 1);
    setActiveIndex(preferred ?? fallback);
    setOpen(true);
  };

  const closeMenu = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  const choose = (index: number) => {
    const option = options[index];
    if (!option || option.disabled) return;
    closeMenu();
    if (option.value !== value) onChange(option.value);
  };

  /** Cari pilihan berdasarkan huruf yang diketik (buffer direset setelah 500 ms). */
  const findByTypeahead = (char: string) => {
    const state = typeaheadRef.current;
    window.clearTimeout(state.timer);
    state.text += char.toLowerCase();
    state.timer = window.setTimeout(() => {
      state.text = "";
    }, 500);

    const count = options.length;
    const current = open ? activeIndex : selectedIndex;
    const from = state.text.length === 1 ? current + 1 : Math.max(current, 0);
    for (let k = 0; k < count; k += 1) {
      const index = (from + k) % count;
      const option = options[index];
      if (!option.disabled && option.label.toLowerCase().startsWith(state.text)) return index;
    }
    return -1;
  };

  const onTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    const { key } = event;
    const printable =
      key.length === 1 && key !== " " && !event.ctrlKey && !event.metaKey && !event.altKey;

    if (!open) {
      if (key === "ArrowDown" || key === "ArrowUp" || key === "Enter" || key === " ") {
        event.preventDefault();
        openMenu();
      } else if (key === "Home") {
        event.preventDefault();
        openMenu(stepEnabled(options, -1, 1));
      } else if (key === "End") {
        event.preventDefault();
        openMenu(stepEnabled(options, options.length, -1));
      } else if (printable) {
        const match = findByTypeahead(key);
        if (match >= 0) {
          event.preventDefault();
          openMenu(match);
        }
      }
      return;
    }

    if (key === "ArrowDown" || key === "ArrowUp") {
      event.preventDefault();
      const next = stepEnabled(options, activeIndex, key === "ArrowDown" ? 1 : -1);
      if (next >= 0) setActiveIndex(next);
    } else if (key === "Home" || key === "End") {
      event.preventDefault();
      const next =
        key === "Home"
          ? stepEnabled(options, -1, 1)
          : stepEnabled(options, options.length, -1);
      if (next >= 0) setActiveIndex(next);
    } else if (key === "Enter" || key === " ") {
      event.preventDefault();
      if (activeIndex >= 0) choose(activeIndex);
      else closeMenu();
    } else if (key === "Escape") {
      // Jangan sampai ikut menutup modal/panel induk yang mendengarkan Escape.
      event.preventDefault();
      event.stopPropagation();
      closeMenu();
    } else if (key === "Tab") {
      setOpen(false);
    } else if (printable) {
      const match = findByTypeahead(key);
      if (match >= 0) setActiveIndex(match);
    }
  };

  // Posisikan panel terhadap tombol; balik ke atas bila ruang di bawah kurang.
  useLayoutEffect(() => {
    if (!open) return;

    const place = () => {
      const trigger = triggerRef.current;
      const menu = menuRef.current;
      if (!trigger || !menu) return;

      const rect = trigger.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      menu.style.minWidth = `${rect.width}px`;
      menu.style.maxWidth = `${viewportWidth - VIEWPORT_GAP * 2}px`;

      const borders = menu.offsetHeight - menu.clientHeight;
      const natural = Math.min(menu.scrollHeight + borders, MENU_MAX_HEIGHT);
      const below = viewportHeight - rect.bottom - MENU_OFFSET - VIEWPORT_GAP;
      const above = rect.top - MENU_OFFSET - VIEWPORT_GAP;
      const placeBelow = below >= natural || below >= above;
      const room = Math.max(placeBelow ? below : above, MENU_MIN_ROOM);
      const height = Math.min(natural, room);

      menu.style.maxHeight = `${Math.min(MENU_MAX_HEIGHT, room)}px`;
      menu.style.top = `${placeBelow ? rect.bottom + MENU_OFFSET : rect.top - MENU_OFFSET - height}px`;
      menu.style.transformOrigin = placeBelow ? "top" : "bottom";

      menu.style.left = "0px";
      const width = menu.offsetWidth;
      const maxLeft = Math.max(VIEWPORT_GAP, viewportWidth - width - VIEWPORT_GAP);
      menu.style.left = `${Math.min(Math.max(rect.left, VIEWPORT_GAP), maxLeft)}px`;
    };

    const onScroll = (event: Event) => {
      if (menuRef.current?.contains(event.target as Node)) return;
      place();
    };

    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  // Tutup saat menekan di luar tombol dan panel.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // Gulir panel agar pilihan aktif tetap terlihat (tanpa menggulir halaman).
  useEffect(() => {
    if (!open || activeIndex < 0) return;
    const menu = menuRef.current;
    const item = menu?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
    if (!menu || !item) return;
    const top = item.offsetTop - VIEWPORT_GAP;
    const bottom = item.offsetTop + item.offsetHeight + VIEWPORT_GAP;
    if (top < menu.scrollTop) menu.scrollTop = top;
    else if (bottom > menu.scrollTop + menu.clientHeight) menu.scrollTop = bottom - menu.clientHeight;
  }, [open, activeIndex]);

  // Pesan gelembung validasi browser untuk dropdown wajib yang masih kosong.
  useEffect(() => {
    proxyRef.current?.setCustomValidity(required && value === "" ? REQUIRED_MESSAGE : "");
  }, [required, value, hasFormProxy]);

  useEffect(() => {
    const state = typeaheadRef.current;
    const validationTimer = validationTimerRef;
    return () => {
      window.clearTimeout(state.timer);
      window.clearTimeout(validationTimer.current);
    };
  }, []);

  const sizingLabels = placeholder
    ? [...options.map((option) => option.label), placeholder]
    : options.map((option) => option.label);

  const trigger = (
    <button
      ref={triggerRef}
      id={id}
      type="button"
      role="combobox"
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-controls={open ? listId : undefined}
      aria-activedescendant={open && activeIndex >= 0 ? optionId(activeIndex) : undefined}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledby}
      aria-required={required || undefined}
      aria-invalid={ariaInvalid || Boolean(validationMessage) || undefined}
      aria-describedby={validationMessage ? errorId : undefined}
      title={title}
      disabled={disabled}
      onClick={() => (open ? closeMenu() : openMenu())}
      onKeyDown={onTriggerKeyDown}
      onKeyUp={(event) => {
        // Firefox tetap memicu klik dari Spasi pada keyup meski keydown sudah dicegah.
        if (event.key === " ") event.preventDefault();
      }}
      onBlur={(event) => {
        hideValidation();
        if (!menuRef.current?.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
      className={`inline-flex items-center justify-between gap-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
        className ?? DEFAULT_TRIGGER
      }`}
    >
      {/* Semua label ditumpuk tak terlihat agar lebar tombol stabil seperti <select>. */}
      <span className="grid min-w-0 flex-1">
        {sizingLabels.map((label, index) => (
          <span
            key={`${index}-${label}`}
            aria-hidden="true"
            className="invisible col-start-1 row-start-1 truncate"
          >
            {label}
          </span>
        ))}
        <span className={`col-start-1 row-start-1 truncate ${showsPlaceholder ? "opacity-60" : ""}`}>
          {selected?.label ?? placeholder ?? ""}
        </span>
      </span>
      <ChevronDown
        aria-hidden="true"
        className={`h-4 w-4 shrink-0 opacity-60 transition-transform motion-reduce:transition-none ${
          open ? "rotate-180" : ""
        }`}
      />
    </button>
  );

  return (
    <>
      {hasFormProxy ? (
        <span className="relative block">
          {trigger}
          {/*
            Input bayangan agar validasi & FormData bawaan <form> tetap berjalan. Menutupi tombol
            supaya gelembung validasi browser menunjuk ke dropdown; tidak bisa diklik/di-Tab, dan
            saat browser memfokuskannya karena kosong, fokus dipindah ke tombol.
          */}
          <input
            ref={proxyRef}
            tabIndex={-1}
            aria-hidden="true"
            name={name}
            value={value}
            required={required}
            disabled={disabled}
            autoComplete="off"
            inputMode="none"
            onChange={() => {}}
            onFocus={() => {
              triggerRef.current?.focus();
              if (!required || value !== "") return;
              window.clearTimeout(validationTimerRef.current);
              setValidationMessage(REQUIRED_MESSAGE);
              validationTimerRef.current = window.setTimeout(
                () => setValidationMessage(null),
                VALIDATION_VISIBLE_MS,
              );
            }}
            className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
          />
          {/* Gelembung terlihat berasal dari browser; ini untuk pembaca layar. */}
          {validationMessage && (
            <span id={errorId} role="alert" className="sr-only">
              {validationMessage}
            </span>
          )}
        </span>
      ) : (
        trigger
      )}

      {open &&
        createPortal(
          <div
            ref={menuRef}
            id={listId}
            role="listbox"
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledby}
            onMouseDown={(event) => event.preventDefault()}
            className={`fixed z-[80] overflow-y-auto overscroll-contain rounded-2xl border border-gray-200 bg-white p-1.5 text-sm text-gray-700 shadow-xl transition-[opacity,scale] duration-100 ease-out starting:scale-95 starting:opacity-0 motion-reduce:transition-none ${menuClassName}`}
          >
            {options.length === 0 ? (
              <p className="px-3 py-2 text-gray-500">Tidak ada pilihan.</p>
            ) : (
              options.map((option, index) => {
                const isSelected = index === selectedIndex;
                const isActive = index === activeIndex && !option.disabled;
                return (
                  <div
                    key={option.value}
                    id={optionId(index)}
                    data-index={index}
                    role="option"
                    aria-selected={isSelected}
                    aria-disabled={option.disabled || undefined}
                    onMouseMove={() => {
                      if (!option.disabled && index !== activeIndex) setActiveIndex(index);
                    }}
                    onClick={() => choose(index)}
                    className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2 ${
                      option.disabled
                        ? "cursor-not-allowed text-gray-300"
                        : `cursor-pointer ${
                            option.placeholder
                              ? "text-gray-400"
                              : isSelected
                                ? "font-semibold text-primary"
                                : ""
                          }`
                    } ${isActive ? "bg-primary-soft" : ""}`}
                  >
                    <span>{option.label}</span>
                    {isSelected && !option.placeholder && (
                      <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
                    )}
                  </div>
                );
              })
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
