import Link from "next/link";

import { Mail, MapPin } from "lucide-react";
import { SiFacebook, SiInstagram } from "react-icons/si";
import Image from "next/image";
import PageContainer from "@/components/PageContainer";
import { CookieSettingsButton } from "@/components/analytics/GoogleAnalytics";
import { getLegalOwner } from "@/lib/legal-owner";
import { NEIGHBOURS, OF_COVERED_AREA } from "@/lib/neighbours";
import { TERRA } from "@/lib/terra";
import { ZONES } from "@/lib/zones";
import { MONTRA_EMAIL } from "@/lib/montra-email";

const exploreLinks = [
  {
    label: "Negócios",
    href: "/negocios"
  },
  {
    label: "Categorias",
    href: "/categorias"
  },
  ...ZONES.map((zone) => ({
    label: `Comércio ${zone.in}`,
    href: `/zonas/${zone.slug}`
  })),
  ...NEIGHBOURS.map((neighbour) => ({
    label: `Comércio ${neighbour.in}`,
    href: `/concelhos/${neighbour.slug}`
  })),
  {
    label: "Pesquisar",
    href: "/search"
  },
  {
    label: "Agenda",
    href: "/eventos"
  },
  {
    label: "Este fim de semana",
    href: "/eventos/fim-de-semana"
  },
  ...(TERRA.appInterestSegmentId
    ? [{ label: "App em breve", href: "/app" }]
    : [])
];

const businessLinks = [
  {
    label: "Adicionar negócio",
    href: "/criar-negocio"
  },
  {
    label: "Área de cliente",
    href: "/area-cliente"
  },
  {
    label: "Entrar",
    href: "/login"
  }
];

const informationLinks = [
  {
    label: "Sobre",
    href: "/sobre"
  },
  {
    label: "Contactos",
    href: "/contactos"
  },
  {
    label: "Política de Privacidade",
    href: "/politica-de-privacidade"
  },
  {
    label: "Termos e Condições",
    href: "/termos-e-condicoes"
  },
  {
    label: "Política de Cookies",
    href: "/politica-de-cookies"
  },
  // Só existe depois de preenchida na Vercel: ver `docs/informacao-legal.md`.
  ...(getLegalOwner()
    ? [{ label: "Informação legal", href: "/informacao-legal" }]
    : [])
];

export default function Footer() {
  return (
    <footer className="border-t bg-brand-footer">
      <PageContainer className="py-16">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="max-w-md">
            <div className="flex items-center gap-3">
              <Image
                src="/images/new-logo.png"
                alt={`Logótipo da ${TERRA.siteName}`}
                width={200}
                height={100}
              />
            </div>

            <p className="mt-6 leading-7 text-muted-foreground">
              A {TERRA.siteName} é um diretório dedicado ao comércio local,
              ajudando a aproximar pessoas, empresas e serviços da
              região.
            </p>

            <div className="mt-8 space-y-3 text-sm text-muted-foreground">
              <div className="flex items-center gap-3">
                <MapPin className="h-4 w-4 text-primary" />

                <span>{TERRA.name}, Portugal</span>
              </div>

              <div className="flex items-center gap-3">
                <Mail className="h-4 w-4 text-primary" />

                <a
                  href={`mailto:${MONTRA_EMAIL}`}
                  className="transition-colors hover:text-primary"
                >
                  {MONTRA_EMAIL}
                </a>
              </div>
            </div>

            <div className="mt-8 flex gap-3">
              {TERRA.facebookUrl && (
                <Link
                  href={TERRA.facebookUrl}
                  className="flex h-10 w-10 items-center justify-center rounded-full border bg-background transition-colors hover:border-primary hover:text-primary"
                >
                  <SiFacebook className="h-4 w-4" />
                </Link>
              )}

              {TERRA.instagramUrl && (
                <Link
                  href={TERRA.instagramUrl}
                  className="flex h-10 w-10 items-center justify-center rounded-full border bg-background transition-colors hover:border-primary hover:text-primary"
                >
                  <SiInstagram className="h-4 w-4" />
                </Link>
              )}
            </div>
          </div>

          <div>
            <h3 className="font-semibold">Explorar</h3>

            <ul className="mt-5 space-y-3">
              {exploreLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-muted-foreground transition-colors hover:text-primary"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="font-semibold">Empresas</h3>

            <ul className="mt-5 space-y-3">
              {businessLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    // A resposta da área de cliente depende da sessão.
                    prefetch={link.href === "/area-cliente" ? false : undefined}
                    className="text-muted-foreground transition-colors hover:text-primary"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="font-semibold">Informação</h3>

            <ul className="mt-5 space-y-3">
              {informationLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-muted-foreground transition-colors hover:text-primary"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-14 border-t pt-6">
          <div className="flex flex-col gap-3 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
            <p>
              © {new Date().getFullYear()} {TERRA.siteName}. Todos os direitos
              reservados.
            </p>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <p>Criado para promover o comércio local {OF_COVERED_AREA}.</p>
              <CookieSettingsButton />
            </div>
          </div>
        </div>
      </PageContainer>
    </footer>
  );
}
