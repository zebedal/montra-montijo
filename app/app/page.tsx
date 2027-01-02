import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CalendarDays, Heart, MapPin, Search, Store } from "lucide-react";

import { AppInterestForm } from "@/components/app-interest/AppInterestForm";
import PageContainer from "@/components/PageContainer";
import { TERRA } from "@/lib/terra";
import { PHOTOS } from "@/terra/photos";

export const metadata: Metadata = {
  title: "App para telemóvel, em breve",
  description: `A ${TERRA.siteName} vai ter app para iPhone e Android. Deixe o seu email e avisamos quando sair.`,
  alternates: { canonical: "/app" }
};

const features = [
  { icon: Search, text: `Procurar negócios e serviços ${TERRA.of}` },
  { icon: MapPin, text: "Ver o que está aberto perto de si" },
  { icon: Heart, text: "Guardar os negócios de que mais gosta" },
  { icon: CalendarDays, text: "Consultar a agenda de eventos" },
  { icon: Store, text: "Tratar da página do seu negócio, se tiver um" }
];

export default function AppPage() {
  if (!TERRA.appInterestSegmentId) notFound();

  const { image, alt } = PHOTOS.appScreen;

  return (
    <main className="bg-brand-cream">
      <PageContainer className="grid items-center gap-10 py-8 sm:py-14 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
        <div>
          <p className="font-semibold text-brand-primary">
            Em preparação para iPhone e Android
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-balance text-brand-ink sm:text-5xl">
            A {TERRA.siteName} vai ter app
          </h1>

          <ul className="mt-6 space-y-3">
            {features.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3">
                <Icon aria-hidden className="size-5 shrink-0 text-brand-primary" />
                {text}
              </li>
            ))}
          </ul>

          <div className="mt-8">
            <AppInterestForm />
          </div>

          <p className="mt-6 text-muted-foreground">
            Tem um negócio?{" "}
            <Link
              href="/criar-negocio"
              className="font-medium text-brand-primary hover:underline"
            >
              Crie a página dele já, é grátis
            </Link>
            . Também vai aparecer na app.
          </p>
        </div>

        <Image
          src={image}
          alt={alt}
          priority
          sizes="(min-width: 640px) 320px, 260px"
          className="mx-auto w-65 rounded-[2.5rem] border-10 border-brand-ink sm:w-80"
        />
      </PageContainer>
    </main>
  );
}
