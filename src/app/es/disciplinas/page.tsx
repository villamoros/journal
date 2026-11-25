import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { HomeHeader } from "@/components/home-header";
import { ArrowRight, Book } from "@/components/icons";

export const metadata: Metadata = {
  title: "Disciplinas — Villamoros Journal",
  description: "Explora las áreas de conocimiento que estructuran el contenido de Villamoros Journal.",
};

const disciplines = [
  {
    number: "01",
    title: "Arquitectura de Software",
    english: "Software Architecture",
    description: "Fundamentos, estilos, patrones, atributos de calidad, documentación y arquitectura distribuida.",
    count: 24,
    image: "/images/editorial/coastal-cliffs.png",
    imagePosition: "center 55%",
    slug: "arquitectura-de-software",
  },
  {
    number: "02",
    title: "Ingeniería de Software",
    english: "Software Engineering",
    description: "Programación, testing, diseño de APIs, bases de datos, seguridad, DevOps y calidad del software.",
    count: 31,
    image: "/images/editorial/modular-blocks.png",
    imagePosition: "center 52%",
    slug: "ingenieria-de-software",
  },
  {
    number: "03",
    title: "Inteligencia Artificial",
    english: "Artificial Intelligence",
    description: "LLM Engineering, agentes, RAG, evaluación, Prompt Engineering y sistemas de IA aplicada.",
    count: 18,
    image: "/images/editorial/windswept-pine.png",
    imagePosition: "center 48%",
    slug: "inteligencia-artificial",
  },
  {
    number: "04",
    title: "Diseño de Productos",
    english: "Product Design",
    description: "Investigación, diseño de interacción, UX, diseño de sistemas y experiencia de producto.",
    count: 12,
    image: "/images/editorial/coastal-cliffs.png",
    imagePosition: "left 70%",
    slug: "diseno-de-productos",
  },
  {
    number: "05",
    title: "Ingeniería de Sistemas",
    english: "Systems Engineering",
    description: "Pensamiento sistémico, modelado, complejidad, integración y análisis de sistemas.",
    count: 16,
    image: "/images/editorial/windswept-pine.png",
    imagePosition: "center 25%",
    slug: "ingenieria-de-sistemas",
  },
  {
    number: "06",
    title: "Estrategia Tecnológica",
    english: "Technology Strategy",
    description: "Product Management, liderazgo técnico, arquitectura empresarial, gobernanza y decisiones de inversión.",
    count: 14,
    image: "/images/editorial/modular-blocks.png",
    imagePosition: "right 45%",
    slug: "estrategia-tecnologica",
  },
] as const;

export default function DisciplinesPage() {
  return (
    <>
      <HomeHeader />
      <main className="disciplines-page">
        <div className="side-index disciplines-side-index" aria-hidden="true"><span>03 / Disciplinas</span><i /></div>
        <div className="disciplines-shell page-shell">
          <header className="disciplines-intro">
            <div>
              <div className="eyebrow"><span />03 / Disciplinas</div>
              <h1>Explora por <em>disciplinas</em></h1>
            </div>
            <p>Áreas de conocimiento que estructuran el contenido del Journal. Desde la arquitectura de software hasta la estrategia tecnológica, explora ideas, métodos y experiencias prácticas.</p>
          </header>

          <section className="disciplines-grid" aria-label="Disciplinas del Journal">
            {disciplines.map((discipline) => (
              <article className="discipline-card" key={discipline.slug}>
                <Link className="discipline-card-image" href={`/es/articulos?disciplina=${discipline.slug}`} aria-label={`Explorar ${discipline.title}`}>
                  <Image
                    src={discipline.image}
                    alt={`Ilustración editorial de ${discipline.title}`}
                    fill
                    sizes="(max-width: 680px) 100vw, (max-width: 1080px) 50vw, 33vw"
                    style={{ objectPosition: discipline.imagePosition }}
                  />
                </Link>
                <div className="discipline-card-body">
                  <div className="discipline-card-heading">
                    <span>{discipline.number} /</span>
                    <div><h2><Link href={`/es/articulos?disciplina=${discipline.slug}`}>{discipline.title}</Link></h2><small>{discipline.english}</small></div>
                  </div>
                  <p>{discipline.description}</p>
                  <footer>
                    <span><Book />{discipline.count} artículos</span>
                    <Link href={`/es/articulos?disciplina=${discipline.slug}`}>Explorar <ArrowRight /></Link>
                  </footer>
                </div>
              </article>
            ))}
          </section>
        </div>
      </main>
    </>
  );
}
