import type { ReactNode } from "react";
import Image from "next/image";

import PageContainer from "@/components/PageContainer";
import housesImage from "@/public/images/montijo-casas.webp";
import { TERRA } from "@/lib/terra";

type Props = {
  /** O primeiro passo do formulário. */
  children: ReactNode;
  aside: ReactNode;
};

export default function RequestHero({ children, aside }: Props) {
  return (
    <div className="relative">
      <div className="absolute inset-x-0 top-0 h-72 overflow-hidden sm:h-112">
        <Image
          src={housesImage}
          alt=""
          fill
          preload
          sizes="100vw"
          className="object-cover object-[35%_50%]"
        />
        <div className="absolute inset-0 bg-brand-forest/65 lg:bg-transparent lg:bg-linear-to-r lg:from-brand-forest/85 lg:via-brand-forest/65 lg:to-brand-forest/15" />
      </div>
      <PageContainer
        size="lg"
        className="relative pt-7 pb-10 sm:pt-16 sm:pb-16"
      >
        <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">
          Diga-nos do que precisa
        </h1>
        <p className="mt-2 max-w-2xl leading-7 text-white/95 sm:mt-3 sm:text-lg">
          Enviamos o seu pedido a negócios {TERRA.of} que o podem ajudar, e são
          eles que o contactam.
        </p>
        <div className="mt-6 items-start sm:mt-9 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8">
          <div className="rounded-3xl bg-white p-4 shadow-[0_18px_45px_rgba(18,60,43,0.16)] sm:p-8">
            {children}
          </div>
          <div className="hidden lg:block">{aside}</div>
        </div>
      </PageContainer>
    </div>
  );
}
