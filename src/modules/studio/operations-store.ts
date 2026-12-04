import "server-only";

import { postgres } from "@/shared/db/postgres";

export type NewsletterDraft = {
  id: string; title: string; subjectEs: string; subjectEn: string; bodyEs: string; bodyEn: string; revision: number;
};
export type EditorialPlan = { id: string; title: string; day: string; language: "es" | "en" };

export function createStudioOperations(db: ReturnType<typeof postgres>) {
  return {
    async newsletterDrafts(id?: string) {
      const [recent, selected] = await Promise.all([
        db.query<Pick<NewsletterDraft, "id" | "title">>("SELECT id, title FROM newsletter_drafts ORDER BY created_at DESC, id LIMIT 20"),
        id ? db.query<NewsletterDraft>(`
          SELECT id, title, subject_es AS "subjectEs", subject_en AS "subjectEn",
            body_es AS "bodyEs", body_en AS "bodyEn", revision
          FROM newsletter_drafts WHERE id = $1
        `, [id]) : null,
      ]);
      return { recent: recent.rows, selected: selected?.rows[0] };
    },
    async saveNewsletterDraft(input: NewsletterDraft) {
      const values = [input.title, input.subjectEs, input.subjectEn, input.bodyEs, input.bodyEn, input.id];
      if (input.revision > 0) {
        const result = await db.query(`
          UPDATE newsletter_drafts SET title = $1, subject_es = $2, subject_en = $3,
            body_es = $4, body_en = $5, revision = revision + 1 WHERE id = $6 AND revision = $7
        `, [...values, input.revision]);
        return result.rowCount === 1 ? input.id : null;
      }
      await db.query(`
        INSERT INTO newsletter_drafts (title, subject_es, subject_en, body_es, body_en, id, revision)
        VALUES ($1, $2, $3, $4, $5, $6, 1) ON CONFLICT (id) DO NOTHING
      `, values);
      return input.id;
    },
    async editorialPlans(start: string, end: string) {
      const result = await db.query<EditorialPlan>("SELECT id, title, day, language FROM editorial_plans WHERE day >= $1 AND day < $2 ORDER BY day, title, id", [start, end]);
      return result.rows;
    },
    async createEditorialPlan(plan: EditorialPlan) {
      await db.query("INSERT INTO editorial_plans (id, title, day, language) VALUES ($1, $2, $3, $4) ON CONFLICT (id) DO NOTHING",
        [plan.id, plan.title, plan.day, plan.language]);
    },
    async removeEditorialPlan(id: string) {
      await db.query("DELETE FROM editorial_plans WHERE id = $1", [id]);
    },
  };
}

export const newsletterDrafts = (id?: string) => createStudioOperations(postgres()).newsletterDrafts(id);
export const saveNewsletterDraft = (input: NewsletterDraft) => createStudioOperations(postgres()).saveNewsletterDraft(input);
export const editorialPlans = (start: string, end: string) => createStudioOperations(postgres()).editorialPlans(start, end);
export const createEditorialPlan = (plan: EditorialPlan) => createStudioOperations(postgres()).createEditorialPlan(plan);
export const removeEditorialPlan = (id: string) => createStudioOperations(postgres()).removeEditorialPlan(id);
