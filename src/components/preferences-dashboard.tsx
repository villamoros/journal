"use client";

import { FormEvent, useState } from "react";

import { Bell, Book, CheckSquare, ChevronDown, Envelope, Flask, Layers, Refresh, Shield, User } from "./icons";
import { useTheme, type ThemePreference } from "./theme-provider";

const initialSwitches = { resume: true, offline: false, readingTime: true, articles: true, chapters: true, replies: true, weekly: false, activity: true, beta: false };
const initialTopics = ["Arquitectura de Software", "Ingeniería de Software", "Inteligencia Artificial", "Estrategia", "Tecnología"];

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} className={`preference-switch ${checked ? "on" : ""}`} onClick={onChange}><span /></button>;
}

export function PreferencesDashboard() {
  const { preference: theme, setPreference: setTheme } = useTheme();
  const [fontSize, setFontSize] = useState(45);
  const [switches, setSwitches] = useState(initialSwitches);
  const [topics, setTopics] = useState<string[]>(initialTopics);
  const [saved, setSaved] = useState(false);

  const toggle = (key: keyof typeof switches) => setSwitches((current) => ({ ...current, [key]: !current[key] }));
  const toggleTopic = (topic: string) => setTopics((current) => current.includes(topic) ? current.filter((item) => item !== topic) : [...current, topic]);
  const reset = () => { setTheme("light"); setFontSize(45); setSwitches(initialSwitches); setTopics(initialTopics); setSaved(false); };
  const submit = (event: FormEvent) => { event.preventDefault(); setSaved(true); };

  return (
    <form className="preferences-dashboard" onSubmit={submit}>
      <header className="preferences-heading"><div className="eyebrow"><span />Mi espacio / Preferencias</div><h1>Preferencias</h1><p>Personaliza tu experiencia de lectura, notificaciones y privacidad en Villamoros Journal.</p></header>
      <div className="preferences-layout">
        <div className="preferences-column">
          <section className="preference-panel profile-panel"><h2><span />Perfil</h2><div className="profile-form-avatar">JV<small>✎</small></div><div className="profile-fields"><label>Nombre<input defaultValue="Juan Villamoros" /></label><label>Usuario<input defaultValue="@villamoros" /></label><label>Bio<textarea defaultValue="Software developer, arquitecto de soluciones y escritor en temas de ingeniería, producto e IA." maxLength={100} /><small>96 / 100</small></label></div></section>
          <section className="preference-panel compact-panel"><h2><span />Cuenta</h2><div><Envelope /><strong>Correo electrónico</strong><small>juan@villamoros.tech</small><ChevronDown /></div><div><Shield /><strong>Contraseña</strong><small>••••••••</small><ChevronDown /></div><div><Shield /><strong>Verificación en dos pasos</strong><small>Desactivada</small><ChevronDown /></div></section>
          <section className="preference-panel compact-panel"><h2><span />Lectura</h2><div><Book /><span><strong>Continuar donde lo dejé</strong><small>Reanuda la lectura automáticamente.</small></span><Toggle checked={switches.resume} onChange={() => toggle("resume")} label="Continuar donde lo dejé" /></div><div><Layers /><span><strong>Guardar lecturas sin conexión</strong><small>Descarga artículos para leer sin internet.</small></span><Toggle checked={switches.offline} onChange={() => toggle("offline")} label="Guardar lecturas sin conexión" /></div><div><Book /><span><strong>Mostrar tiempo estimado de lectura</strong></span><Toggle checked={switches.readingTime} onChange={() => toggle("readingTime")} label="Mostrar tiempo estimado de lectura" /></div></section>
          <section className="preference-panel topics-panel"><h2><span />Temas de interés</h2><p>Elige los temas que más te interesan para personalizar tus recomendaciones.</p><div>{["Arquitectura de Software", "Ingeniería de Software", "Inteligencia Artificial", "Productos Digitales", "Sistemas", "Estrategia", "Gestión y Liderazgo", "Tecnología", "Otros"].map((topic) => <button key={topic} type="button" className={topics.includes(topic) ? "selected" : ""} aria-pressed={topics.includes(topic)} onClick={() => toggleTopic(topic)}><i>{topics.includes(topic) ? "✓" : ""}</i>{topic}</button>)}</div></section>
        </div>

        <div className="preferences-column">
          <section className="preference-panel appearance-panel"><h2><span />Apariencia</h2><p>Elige cómo se ve todo el Journal.</p><div className="theme-options">{([['light', 'Claro'], ['dark', 'Oscuro'], ['system', 'Automático']] as const).map(([value, label]) => <button type="button" key={value} className={`${value === 'system' ? 'automatico' : value === 'dark' ? 'oscuro' : 'claro'} ${theme === value ? "selected" : ""}`} aria-pressed={theme === value} onClick={() => setTheme(value as ThemePreference)}><i />{label}</button>)}</div><label className="font-slider"><span>Tamaño de texto</span><b>A−</b><input type="range" min="0" max="100" value={fontSize} aria-label="Tamaño de texto" onChange={(event) => setFontSize(Number(event.target.value))} /><b>A+</b></label></section>
          <section className="preference-panel compact-panel notification-panel"><h2><span />Notificaciones</h2>{[["articles", Bell, "Nuevos artículos", "Aviso cuando se publique contenido nuevo."], ["chapters", Layers, "Nuevos capítulos de series", "Actualizaciones de las series que sigues."], ["replies", Book, "Respuestas a mis comentarios", "Cuando alguien responda o mencione tu comentario."], ["weekly", Envelope, "Resumen semanal", "Un correo con lo más relevante de la semana."]].map(([key, Icon, title, description]) => { const ItemIcon = Icon as typeof Bell; const switchKey = key as keyof typeof switches; return <div key={String(key)}><ItemIcon /><span><strong>{String(title)}</strong><small>{String(description)}</small></span><Toggle checked={switches[switchKey]} onChange={() => toggle(switchKey)} label={String(title)} /></div>; })}</section>
          <section className="preference-panel compact-panel"><h2><span />Privacidad</h2><div><Shield /><span><strong>Visibilidad de mi actividad</strong><small>Muestra mis lecturas, comentarios y aportes en la comunidad.</small></span><Toggle checked={switches.activity} onChange={() => toggle("activity")} label="Visibilidad de mi actividad" /></div><div><User /><span><strong>Perfil en la comunidad</strong><small>Visible para otros lectores.</small></span><ChevronDown /></div></section>
          <section className="preference-panel compact-panel"><h2><span />Funciones en prueba (Beta)</h2><div><Flask /><span><strong>Acceder a nuevas funciones</strong><small>Prueba y envía feedback sobre características en desarrollo.</small></span><Toggle checked={switches.beta} onChange={() => toggle("beta")} label="Acceder a nuevas funciones" /></div></section>
        </div>

        <aside className="preferences-preview"><div className="preview-card"><div className="eyebrow light"><span />Vista previa</div><h2>Así se verá<br />tu experiencia</h2><p>Un Journal claro, legible y personalizado según tus preferencias.</p></div><button type="submit" className="save-preferences"><CheckSquare />{saved ? "Cambios guardados" : "Guardar cambios"}</button><button type="button" className="reset-preferences" onClick={reset}><Refresh />Restablecer ajustes</button></aside>
      </div>
    </form>
  );
}
