import { Helmet } from "react-helmet-async";

interface SEOProps {
  title?: string;
  description: string;
  path?: string;
  noindex?: boolean;
}

export default function SEO({
  title,
  description,
  path = "/",
  noindex = false,
}: SEOProps) {
  const siteName = "Nexora Education and Career Academy";
  const baseUrl = "https://www.nexoracareer.in";
  const canonicalUrl = `${baseUrl}${path}`;

  const pageTitle = title
    ? `${title} | Nexora Education and Career Academy`
    : siteName;

  return (
    <Helmet>
      <title>{pageTitle}</title>
      <meta name="description" content={description} />
      <meta
        name="robots"
        content={noindex ? "noindex, nofollow" : "index, follow"}
      />
      <link rel="canonical" href={canonicalUrl} />

      <meta property="og:type" content="website" />
      <meta property="og:site_name" content={siteName} />
      <meta property="og:title" content={pageTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={canonicalUrl} />

      <meta name="twitter:card" content="summary" />
      <meta name="twitter:title" content={pageTitle} />
      <meta name="twitter:description" content={description} />
    </Helmet>
  );
}
