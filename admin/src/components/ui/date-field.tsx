import * as React from "react"
import { id as idLocale, enUS } from "date-fns/locale"
import { cn } from "@/lib/utils"
import { controlCls } from "./control"
import { Calendar } from "./calendar"
import { Popover, PopoverContent, PopoverTrigger } from "./popover"
import { useLang } from "@/context/LangContext"

const pad = (n: number) => String(n).padStart(2, "0")
const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const fromIso = (s?: string | number | readonly string[]) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s ?? ""))
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : undefined
}

type Props = Omit<React.ComponentProps<"input">, "type" | "value" | "defaultValue" | "onChange" | "onBlur"> & {
  value?: string
  defaultValue?: string
  onChange?: (e: { target: { value: string } }) => void
  onBlur?: () => void
}

/** The calendar with Today and Clear: the inside of the date field's popup, also used on its own (card date chip). */
function DatePanel({ value, min, max, required, onPick }: { value?: string; min?: string; max?: string; required?: boolean; onPick: (v: string) => void }) {
  const { lang, t } = useLang()
  const date = fromIso(value)
  const lo = fromIso(min), hi = fromIso(max)
  const foot = "press min-h-8 rounded-lg px-2 text-xs font-medium text-ink2 hover:bg-surface3 hover:text-ink"
  return (
    <>
      <Calendar
        mode="single"
        locale={lang === "id" ? idLocale : enUS}
        weekStartsOn={1}
        selected={date}
        defaultMonth={date ?? new Date()}
        onSelect={(d) => d && onPick(toIso(d))}
        disabled={[...(lo ? [{ before: lo }] : []), ...(hi ? [{ after: hi }] : [])]}
        className="p-0"
      />
      <div className="flex items-center justify-between border-t border-border pt-1">
        <button type="button" className={foot} onClick={() => onPick(toIso(new Date()))}>{t("Today")}</button>
        {!required && date && <button type="button" className={foot} onClick={() => onPick("")}>{t("Clear")}</button>}
      </div>
    </>
  )
}

/** The one date control: a field that shows the date and opens a small calendar. Same value format as <input type="date"> (YYYY-MM-DD). */
function DateField({ className, value, defaultValue, onChange, onBlur, min, max, required, disabled, placeholder, id, ...rest }: Props) {
  const { lang, t } = useLang()
  const [inner, setInner] = React.useState(defaultValue ?? "")
  const current = value ?? inner
  const date = fromIso(current)
  const [open, setOpen] = React.useState(false)
  const wasOpen = React.useRef(false)
  React.useEffect(() => {
    if (wasOpen.current && !open) onBlur?.()
    wasOpen.current = open
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const label = date ? date.toLocaleDateString(lang === "id" ? "id-ID" : "en-GB", { day: "numeric", month: "short", year: "numeric" }) : (placeholder ?? t("Pick a date"))
  const set = (v: string) => { setInner(v); onChange?.({ target: { value: v } }); setOpen(false) }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        id={id}
        disabled={disabled}
        aria-label={rest["aria-label"]}
        data-slot="input"
        data-empty={date ? undefined : ""}
        className={cn(controlCls, "inline-flex w-auto min-w-36 items-center justify-between gap-2 py-1 text-left data-[empty]:text-muted", className)}
      >
        <span className="tnum truncate">{label}</span>
        <svg viewBox="0 0 16 16" className="h-4 w-4 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="2.25" y="3.25" width="11.5" height="10.5" rx="2.5" /><path d="M2.5 6.75h11M5.5 1.75v2.5M10.5 1.75v2.5" />
        </svg>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto gap-1 p-2">
        <DatePanel value={current} min={min as string | undefined} max={max as string | undefined} required={required} onPick={set} />
      </PopoverContent>
    </Popover>
  )
}

export { DateField, DatePanel }
