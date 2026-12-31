"use client";

import { useRef, useState } from "react";
import { Camera, X } from "lucide-react";

import { shrinkPhoto } from "@/components/service-requests/photo";
import { Button } from "@/components/ui/button";

type Props = {
  photo: string;
  onChange: (photo: string) => void;
};

export default function PhotoField({ photo, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError("");
    try {
      onChange(await shrinkPhoto(file));
    } catch {
      setError("Não conseguimos abrir esta fotografia. Experimente outra.");
    }
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        aria-label="Fotografia"
        className="hidden"
        onChange={(event) => {
          void handleFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      {photo ? (
        <div className="flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- imagem local em data: */}
          <img
            src={photo}
            alt="Fotografia que vai com o pedido"
            className="size-20 rounded-xl border object-cover"
          />
          <Button
            type="button"
            variant="outline"
            className="h-12 bg-white px-5 text-base text-brand-ink"
            onClick={() => onChange("")}
          >
            <X />
            Retirar
          </Button>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="h-12 bg-white px-5 text-base text-brand-ink"
          onClick={() => inputRef.current?.click()}
        >
          <Camera />
          Juntar fotografia
        </Button>
      )}
      {error && (
        <p
          role="alert"
          className="mt-2 w-fit rounded-lg bg-white px-3 py-1 text-sm font-medium text-destructive"
        >
          {error}
        </p>
      )}
    </div>
  );
}
