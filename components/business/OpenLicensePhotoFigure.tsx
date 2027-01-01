import Image from "next/image";
import Link from "next/link";

import type { OpenLicensePhoto } from "@/lib/open-license-photos";

type Props = {
  photo: OpenLicensePhoto;
  businessId: string;
  businessName: string;
  isBusinessOwner: boolean;
};

const linkClassName = "underline underline-offset-2 hover:text-foreground";

export function OpenLicensePhotoFigure({
  photo,
  businessId,
  businessName,
  isBusinessOwner
}: Props) {
  return (
    <figure id="galeria" tabIndex={-1} className="scroll-mt-32 outline-none">
      <div className="relative aspect-video overflow-hidden rounded-xl bg-muted">
        <Image
          src={photo.src}
          alt={photo.alt ?? `Fachada de ${businessName}`}
          fill
          sizes="(min-width: 1024px) 66vw, 100vw"
          className="object-contain"
        />
      </div>

      <figcaption className="mt-2 text-xs leading-5 text-muted-foreground">
        <a
          href={photo.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={linkClassName}
        >
          Fotografia
        </a>{" "}
        de{" "}
        <a
          href={photo.authorUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={linkClassName}
        >
          {photo.author}
        </a>
        , no {photo.sourceName}, {photo.takenIn}. Licença{" "}
        <a
          href={photo.licenseUrl}
          target="_blank"
          rel="license noopener noreferrer"
          className={linkClassName}
        >
          {photo.license}
        </a>
        . {photo.edits}
        {isBusinessOwner && (
          <>
            {" "}
            <Link
              href={`/area-cliente/negocio/${businessId}/editar`}
              className={linkClassName}
            >
              Adicione uma fotografia sua para substituir esta.
            </Link>
          </>
        )}
      </figcaption>
    </figure>
  );
}
