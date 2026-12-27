"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { dateKey } from "./model";

function shift(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function AgendaCalendar({ date, selectedKey, locale, disabled, selectDate }: {
  date: Date;
  selectedKey: string;
  locale: string;
  disabled: boolean;
  selectDate: (key: string) => void;
}) {
  const panel = useRef<HTMLElement>(null);
  const [monthly, setMonthly] = useState(false);
  const monthStart = new Date(date.getFullYear(), date.getMonth(), 1, 12);
  const monthDays = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const monthWeeks = Math.ceil((monthStart.getDay() + monthDays) / 7);
  useEffect(() => {
    const element = panel.current;
    if (!element) return;
    const header = element.querySelector<HTMLElement>(".section-head");
    // Fit the actual month and wrapped toolbar, including at browser zoom.
    const measure = () => {
      const styles = getComputedStyle(element);
      const width = element.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight);
      const height = element.clientHeight - parseFloat(styles.paddingTop) - parseFloat(styles.paddingBottom);
      const gap = parseFloat(styles.rowGap);
      const requiredHeight = (header?.offsetHeight ?? 44) + 24 + gap * 3
        + monthWeeks * 44 + (monthWeeks - 1) * 6;
      setMonthly(width >= 280 && height >= requiredHeight);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    if (header) observer.observe(header);
    measure();
    return () => observer.disconnect();
  }, [monthWeeks]);

  const language = locale === "ar" ? "ar-LB-u-ca-gregory" : "en-US";
  const format = (value: Date, options: Intl.DateTimeFormatOptions) =>
    value.toLocaleDateString(language, options);
  const month = selectedKey ? format(date, { month: "long", year: "numeric" }) : "…";
  const first = monthly ? monthStart : date;
  const start = shift(first, -first.getDay());
  const today = dateKey(new Date());
  function navigate(direction: -1 | 1) {
    if (!monthly) {
      selectDate(dateKey(shift(date, direction * 7)));
      return;
    }
    const next = new Date(date.getFullYear(), date.getMonth() + direction, 1, 12);
    const last = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    next.setDate(Math.min(date.getDate(), last));
    selectDate(dateKey(next));
  }

  return (
    <section ref={panel} className="week panel agenda-calendar" data-view={monthly ? "month" : "week"} aria-label="اختيار اليوم">
      <div className="section-head">
        <h2>
          <CalendarDays />
          {month}
        </h2>
        <div className="week-actions">
          <button
            aria-label={monthly ? "الشهر السابق" : "الأسبوع السابق"}
            className="icon"
            disabled={disabled}
            onClick={() => navigate(-1)}
          >
            <ChevronRight />
          </button>
          <button
            className="today"
            disabled={disabled}
            onClick={() => selectDate(dateKey(new Date()))}
          >
            اليوم
          </button>
          <button
            aria-label={monthly ? "الشهر التالي" : "الأسبوع التالي"}
            className="icon"
            disabled={disabled}
            onClick={() => navigate(1)}
          >
            <ChevronLeft />
          </button>
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="date-picker"
                title={"\u0627\u062e\u062a\u064a\u0627\u0631 \u062a\u0627\u0631\u064a\u062e"}
                aria-label={"\u0627\u062e\u062a\u064a\u0627\u0631 \u062a\u0627\u0631\u064a\u062e"}
                disabled={disabled}
              >
                <CalendarDays size={17} />
              </button>
            </PopoverTrigger>
            <PopoverContent className="date-popover" align="end">
              <Calendar
                mode="single"
                selected={date}
                disabled={disabled}
                onSelect={(selected) => {
                  if (selected) selectDate(dateKey(selected));
                }}
                aria-label={"\u0627\u062e\u062a\u064a\u0627\u0631 \u062a\u0627\u0631\u064a\u062e"}
              />
            </PopoverContent>
          </Popover>
        </div>
      </div>
      {monthly && (
        <div className="calendar-weekdays" aria-hidden="true">
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i} title={format(shift(start, i), { weekday: "long" })}>
              <span className="weekday-full">{format(shift(start, i), { weekday: "short" })}</span>
              <span className="weekday-narrow">{format(shift(start, i), { weekday: "narrow" })}</span>
            </span>
          ))}
        </div>
      )}
      <div className="days" style={monthly ? { gridTemplateRows: `repeat(${monthWeeks}, minmax(44px, 1fr))` } : undefined}>
        {Array.from({ length: monthly ? monthWeeks * 7 : 7 }, (_, i) => {
          const d = shift(start, i), k = dateKey(d);
          return (
            <button
              type="button"
              disabled={disabled}
              className={[k === selectedKey ? "chosen" : "", monthly && d.getMonth() !== date.getMonth() ? "outside-month" : ""].filter(Boolean).join(" ")}
              aria-label={format(d, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
              aria-pressed={k === selectedKey}
              aria-current={k === today ? "date" : undefined}
              key={k}
              onClick={() => selectDate(k)}
            >
              {!monthly && <span>
                <span className="weekday-full">{selectedKey ? format(d, { weekday: "short" }) : "\u2026"}</span>
                <span className="weekday-narrow">{selectedKey ? format(d, { weekday: "narrow" }) : "\u2026"}</span>
              </span>}
              <b>{selectedKey ? d.getDate().toLocaleString(language) : "\u2026"}</b>
            </button>
          );
        })}
      </div>
    </section>
  );
}
