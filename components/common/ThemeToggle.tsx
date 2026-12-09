"use client";

import { useTheme } from "@/hooks/useTheme";
import Icon from "./Icon";

export default function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button type="button" className="icon-btn" aria-label={`Switch to ${next} theme`} onClick={toggle}>
      <Icon name={theme === "dark" ? "light_mode" : "dark_mode"} size={21} />
    </button>
  );
}
