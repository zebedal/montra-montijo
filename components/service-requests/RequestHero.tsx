import type { ReactNode } from "react";
import Image from "next/image";

import PageContainer from "@/components/PageContainer";
import squareImage from "@/public/images/montijo-praca.webp";

/** Duas versões para comparar. A que não for escolhida deve sair. */
export type HeroVariant = "a" | "b";

export const getHeroVariant = (value: string | null): HeroVariant =>
  value === "b" ? "b" : "a";

const COLUMNS = "lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-16";

function Heading() {
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">
        Diga-nos do que precisa
      </h1>
      <p className="mt-2 max-w-2xl leading-7 text-white/90 sm:mt-3 sm:text-lg">
        Enviamos o seu pedido a negócios do Montijo que o podem ajudar, e são
        eles que o contactam.
      </p>
    </>
  );
}

type Props = {
  variant: HeroVariant;
  /** O campo onde se escreve o pedido. */
  field: ReactNode;
  /** O resto do primeiro passo. */
  children: ReactNode;
  aside: ReactNode;
};

export default function RequestHero({
  variant,
  field,
  children,
  aside
}: Props) {
  if (variant === "b") {
    return (
      <div className="relative">
        <div className="absolute inset-x-0 top-0 h-72 overflow-hidden sm:h-112">
          <Image
            src={squareImage}
            alt=""
            fill
            preload
            sizes="100vw"
            className="object-cover object-[60%_35%]"
          />
          <div className="absolute inset-0 bg-brand-forest/70" />
        </div>
        <PageContainer
          size="lg"
          className="relative pt-7 pb-10 sm:pt-16 sm:pb-16"
        >
          <Heading />
          <div className={`mt-6 sm:mt-9 ${COLUMNS} items-start`}>
            <div className="rounded-3xl bg-white p-4 shadow-[0_18px_45px_rgba(18,60,43,0.16)] sm:p-8">
              {field}
              <div className="mt-7">{children}</div>
            </div>
            <div className="hidden lg:block">{aside}</div>
          </div>
        </PageContainer>
      </div>
    );
  }

  return (
    <>
      <div className="bg-brand-primary">
        <PageContainer
          size="lg"
          className={`pt-7 pb-6 sm:pt-14 sm:pb-8 ${COLUMNS}`}
        >
          <div>
            <Heading />
            <div className="mt-5 sm:mt-8">{field}</div>
          </div>
          <div className="relative hidden lg:block">
            <div className="absolute inset-x-0 top-0 z-10">{aside}</div>
          </div>
        </PageContainer>
      </div>
      {/* O recorte do toldo do logótipo. */}
      <div
        aria-hidden="true"
        className="h-5 bg-[radial-gradient(circle_at_50%_0,var(--color-brand-primary)_1.2rem,transparent_1.25rem)] bg-[length:2.5rem_1.25rem] bg-repeat-x"
      />
      <PageContainer
        size="lg"
        className={`pt-6 pb-10 sm:pb-16 lg:min-h-96 ${COLUMNS}`}
      >
        <div>{children}</div>
      </PageContainer>
    </>
  );
}
