"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";

export type ComboItem = {
  value: string;
  /** Texto mostrado no campo depois de escolhido (ex.: "Moradia › Aluguel"). */
  label: string;
  /** Texto mostrado na lista (subcategorias aparecem recuadas). */
  display: string;
  /** Título do bloco na lista (ex.: "Despesas fixas"). */
  section: string;
  /** Texto usado na busca: nome + nome da categoria pai. */
  search: string;
  sub?: boolean;
};

/** Minúsculas e sem acento, para "alimentacao" achar "Alimentação". */
export const normalize = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

const EMPTY_LABEL = "Sem categoria";

/**
 * Campo de categoria em que dá para digitar: a lista abaixo vai filtrando
 * (sem diferenciar acentos/maiúsculas) e Enter, Tab ou clique escolhe.
 * Envia o valor num <input type="hidden"> com o mesmo `name` do antigo <select>.
 */
export function CategoryCombobox({
  items,
  defaultValue = "",
  name,
  onChange,
  className = "input",
}: {
  items: ComboItem[];
  defaultValue?: string;
  name?: string;
  onChange?: (v: string) => void;
  className?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  const selected = items.find((i) => i.value === value);
  const selectedLabel = selected?.label ?? EMPTY_LABEL;
  const [text, setText] = useState(selectedLabel);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState(false);
  const [active, setActive] = useState(0);
  const [rect, setRect] = useState<{ left: number; top: number; width: number; height: number; up: boolean } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();

  const options = useMemo(() => {
    const all: ComboItem[] = [
      { value: "", label: EMPTY_LABEL, display: EMPTY_LABEL, section: "", search: normalize(EMPTY_LABEL) },
      ...items,
    ];
    const q = normalize(text);
    if (!typed || !q) return all;
    const words = q.split(/\s+/);
    const hits = all.filter((o) => words.every((w) => o.search.includes(w)));
    // Quem começa com o que foi digitado vem primeiro.
    return [...hits.filter((o) => normalize(o.display).startsWith(q)), ...hits.filter((o) => !normalize(o.display).startsWith(q))];
  }, [items, text, typed]);

  const place = () => {
    const r = inputRef.current?.getBoundingClientRect();
    if (!r) return;
    const below = window.innerHeight - r.bottom;
    setRect({ left: r.left, top: r.bottom, width: Math.max(r.width, 240), height: r.height, up: below < 260 && r.top > below });
  };

  useLayoutEffect(() => {
    if (!open) return;
    place();
    const onMove = () => place();
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [open]);

  // Mantém o item destacado visível ao andar com as setas.
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const openList = () => {
    setTyped(false);
    setText(selectedLabel);
    setActive(Math.max(0, [{ value: "" }, ...items].findIndex((o) => o.value === value)));
    setOpen(true);
  };

  const choose = (o: ComboItem) => {
    setOpen(false);
    setTyped(false);
    if (o.value !== value) {
      setValue(o.value);
      onChange?.(o.value);
    }
  };

  const close = () => {
    setOpen(false);
    setTyped(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return openList();
      const n = options.length;
      if (n) setActive((a) => (e.key === "ArrowDown" ? (a + 1) % n : (a - 1 + n) % n));
    } else if (e.key === "Enter") {
      if (!open) return; // deixa o Enter enviar o formulário normalmente
      e.preventDefault();
      if (options[active]) choose(options[active]);
    } else if (e.key === "Tab") {
      if (open && typed && options[active]) choose(options[active]);
      else if (open) close();
    } else if (e.key === "Escape") {
      if (open) {
        e.preventDefault();
        e.stopPropagation(); // não fecha a janela do lançamento junto
        close();
      }
    }
  };

  let lastSection = "";
  return (
    <div className="relative">
      {name && <input type="hidden" name={name} value={value} />}
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        className={`${className} pr-7`}
        value={open ? text : selectedLabel /* fechado: sempre a categoria escolhida */}
        placeholder="Digite para buscar…"
        onFocus={(e) => {
          e.target.select();
          openList();
        }}
        onClick={(e) => {
          if (open) return;
          // Texto selecionado: o que for digitado substitui a categoria atual.
          e.currentTarget.select();
          openList();
        }}
        onChange={(e) => {
          setText(e.target.value);
          setTyped(true);
          setActive(0);
          if (!open) setOpen(true);
        }}
        onBlur={close}
        onKeyDown={onKeyDown}
      />
      <ChevronDown size={14} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-muted" />
      {open &&
        rect &&
        createPortal(
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            className="fixed z-[60] max-h-64 overflow-y-auto rounded-xl border border-border bg-surface py-1 text-sm text-foreground shadow-xl"
            style={{
              left: rect.left,
              width: rect.width,
              ...(rect.up ? { bottom: window.innerHeight - rect.top + rect.height + 4 } : { top: rect.top + 4 }),
            }}
            // Evita que o clique tire o foco do campo antes de escolher.
            onMouseDown={(e) => e.preventDefault()}
          >
            {options.length === 0 && <li className="px-3 py-2 text-muted">Nenhuma categoria encontrada</li>}
            {options.map((o, i) => {
              const header = o.section && o.section !== lastSection ? o.section : null;
              lastSection = o.section;
              return (
                <li key={o.value || "__vazio"}>
                  {header && <div className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted">{header}</div>}
                  <div
                    role="option"
                    aria-selected={o.value === value}
                    data-index={i}
                    className={`cursor-pointer px-3 py-1.5 ${o.sub ? "pl-7" : ""} ${i === active ? "bg-primary-soft text-primary" : ""} ${
                      o.value === value ? "font-semibold" : ""
                    } ${o.value === "" ? "text-muted" : ""}`}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => choose(o)}
                  >
                    {o.display}
                  </div>
                </li>
              );
            })}
          </ul>,
          document.body,
        )}
    </div>
  );
}
