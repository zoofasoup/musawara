import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "@/lib/utils"
import { controlCls } from "./control"
import { DateField } from "./date-field"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  // Dates use our own calendar field, never the browser's picker.
  if (type === "date") return <DateField className={className} {...(props as React.ComponentProps<typeof DateField>)} />
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(controlCls, "py-1 file:mr-3 file:border-0 file:bg-transparent file:text-sm file:font-medium", className)}
      {...props}
    />
  )
}

export { Input }
