import type { CSSProperties } from "react";

import type { FormExperienceSettings } from "@/types/api";

type ExperienceStyle = CSSProperties & Record<`--form-${string}`, string>;

function readableTextColor(hex: string): string {
  const value = hex.replace("#", "");
  const red = Number.parseInt(value.slice(0, 2), 16);
  const green = Number.parseInt(value.slice(2, 4), 16);
  const blue = Number.parseInt(value.slice(4, 6), 16);
  const luminance = (red * 299 + green * 587 + blue * 114) / 1000;
  return luminance > 150 ? "#17211d" : "#ffffff";
}

export function experienceStyle(settings: FormExperienceSettings): ExperienceStyle {
  return {
    "--form-background": settings.theme_background_color,
    "--form-text": settings.theme_text_color,
    "--form-accent": settings.theme_accent_color,
    "--form-accent-text": readableTextColor(settings.theme_accent_color),
    "--form-button": settings.theme_button_color,
    "--form-button-text": readableTextColor(settings.theme_button_color),
  };
}
