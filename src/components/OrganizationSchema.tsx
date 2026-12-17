import { Helmet } from "react-helmet-async";

const organizationData = {
  "@context": "https://schema.org",
  "@type": "EducationalOrganization",
  "@id": "https://www.nexoracareer.in/#organization",
  name: "Nexora Education and Career Academy",
  alternateName: "Nexora",
  url: "https://www.nexoracareer.in/",
  logo: "https://www.nexoracareer.in/logo.svg",
  description:
    "Nexora Education and Career Academy helps students explore colleges, entrance exams, admission opportunities and career guidance across India."
};

export default function OrganizationSchema() {
  return (
    <Helmet>
      <script type="application/ld+json">
        {JSON.stringify(organizationData)}
      </script>
    </Helmet>
  );
}
