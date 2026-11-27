import { EditorialArticlePage, editorialMetadata, type EditorialArticleProps } from "@/components/editorial-article-page";

export async function generateMetadata({ params }: EditorialArticleProps) {
  return editorialMetadata("en", (await params).slug);
}

export default async function Page({ params }: EditorialArticleProps) {
  return <EditorialArticlePage locale="en" slug={(await params).slug} />;
}
