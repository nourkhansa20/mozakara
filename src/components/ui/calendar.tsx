"use client";

import { DayPicker } from "react-day-picker";
import { cn } from "@/lib/utils";

function Calendar({ className, ...props }: React.ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      dir="rtl"
      weekStartsOn={0}
      showOutsideDays
      className={cn("calendar", className)}
      {...props}
    />
  );
}

export { Calendar };
