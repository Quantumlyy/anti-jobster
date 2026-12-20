import { useState } from "react";
import { Check, Moon, Snowflake } from "lucide-react";
import { isFeatureEnabled } from "@/lib/constants";

export function useAppearance(accountKey: string) {
  const available = isFeatureEnabled("winterTheme");
  const key = `antijobster.theme.${accountKey}`;
  const [winter, setWinter] = useState(() => {
    try {
      return available && localStorage.getItem(key) === "winter";
    } catch {
      return false;
    }
  });
  function choose(enabled: boolean) {
    setWinter(enabled);
    try {
      localStorage.setItem(key, enabled ? "winter" : "standard");
    } catch {
      // If storage is blocked the preference still works for this session.
    }
  }
  return { available, winter: available && winter, choose };
}

export function Appearance({ available, winter, choose }: ReturnType<typeof useAppearance>) {
  if (!available) return null;
  return (
    <section className="surface appearance">
      <h2>Appearance</h2>
      <div className="two-up">
        {[false, true].map(seasonal => (
          <button key={String(seasonal)} aria-pressed={winter === seasonal} onClick={() => choose(seasonal)}>
            <span className={`swatch ${seasonal ? "ice" : ""}`} aria-hidden="true">
              <span /><span /><span />
            </span>
            <span>{seasonal ? <Snowflake /> : <Moon />}{seasonal ? "Winter" : "Standard"}{winter === seasonal && <Check />}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
