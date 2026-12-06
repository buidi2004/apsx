import RogNavbar from "@/components/sites/rog-asus/RogNavbar";
import RogPromoBar from "@/components/sites/rog-asus/RogPromoBar";
import RogHeroCarousel from "@/components/sites/rog-asus/RogHeroCarousel";
import RogProductCategories from "@/components/sites/rog-asus/RogProductCategories";
import RogHighlights from "@/components/sites/rog-asus/RogHighlights";
import RogJoinRepublic from "@/components/sites/rog-asus/RogJoinRepublic";
import RogFooter from "@/components/sites/rog-asus/RogFooter";
import RogChatWidget from "@/components/sites/rog-asus/RogChatWidget";
import { RogApi } from "@/lib/api-client";
import {
  mapCategories,
  mapHeroSlides,
  mapHighlightArticles,
} from "@/lib/home-mappers";

export const revalidate = 60;

export default async function Home() {
  const [slidesRes, categoriesRes, articlesRes, configRes] = await Promise.allSettled([
    RogApi.getHeroSlides(),
    RogApi.getCategories(),
    RogApi.getArticles("highlights"),
    RogApi.getSiteConfig(),
  ]);

  const initialSlides =
    slidesRes.status === "fulfilled" ? mapHeroSlides(slidesRes.value) : undefined;
  const initialCategories =
    categoriesRes.status === "fulfilled" ? mapCategories(categoriesRes.value) : undefined;
  const initialArticles =
    articlesRes.status === "fulfilled" ? mapHighlightArticles(articlesRes.value) : undefined;
  const siteConfig = configRes.status === "fulfilled" ? configRes.value : null;

  return (
    <div className="rog-page">
      <RogNavbar />
      <RogPromoBar />
      <main>
        <RogHeroCarousel initialSlides={initialSlides} />
        <RogProductCategories
          initialCategories={initialCategories}
          initialTitle={siteConfig?.homeProductsTitle}
        />
        <RogHighlights
          initialArticles={initialArticles}
          initialTitle={siteConfig?.homeHighlightsTitle}
        />
        <RogJoinRepublic />
      </main>
      <RogFooter />
      <RogChatWidget />
    </div>
  );
}
