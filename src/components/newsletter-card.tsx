"use client";

import { FormEvent, useState } from "react";

import { ArrowRight } from "./icons";

export function NewsletterCard() {
  const [sent, setSent] = useState(false);

  function subscribe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSent(true);
  }

  return (
    <aside className="newsletter-card" aria-labelledby="newsletter-heading">
      <div className="eyebrow light"><span />Newsletters</div>
      <h2 id="newsletter-heading">Ideas que merecen una segunda lectura.</h2>
      <p>Nuevos ensayos, series y reflexiones técnicas. Directamente en tu correo.</p>
      {sent ? (
        <p className="newsletter-success" role="status">Gracias. Te avisaremos cuando abra la lista.</p>
      ) : (
        <form onSubmit={subscribe}>
          <label className="sr-only" htmlFor="newsletter-email">Correo electrónico</label>
          <input id="newsletter-email" type="email" placeholder="tu@email.com" required />
          <button type="submit" aria-label="Suscribirme"><ArrowRight /></button>
        </form>
      )}
      <div className="newsletter-languages"><span>ES</span><span>EN</span></div>
      <div className="newsletter-art" />
    </aside>
  );
}
