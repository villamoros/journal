import { THEME_STORAGE_KEY } from "./contracts";

export function initialThemeScript(browserStorageAllowed: boolean) {
  const storage = browserStorageAllowed
    ? `try{var saved=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});if(saved==="light"||saved==="dark")theme=saved;}catch{}`
    : "";
  return `(function(){var theme=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";${storage}document.documentElement.dataset.theme=theme==="dark"?"ink":"paper";document.documentElement.style.colorScheme=theme})()`;
}
