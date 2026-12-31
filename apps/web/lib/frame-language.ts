import { translator, isLocale, languageTag } from "./translate";
// Sandboxed games receive public labels only. Keep raw game state and model
// payloads independent of the spectator's language.
let render = translator({});
export const display = (value: string) => render(value);
export function watchLanguage(redraw: () => void) {
  window.addEventListener("message", ({ source, data }) => {
    if (source !== parent || data?.type !== "gg:language" || !isLocale(data.locale) || !data.messages) return;
    document.documentElement.lang = languageTag(data.locale);
    render = translator(data.messages);
    redraw();
  });
}
