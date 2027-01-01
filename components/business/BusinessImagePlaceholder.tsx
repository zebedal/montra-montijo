import { Store } from "lucide-react";

import { categoryIcons } from "@/lib/category-icons";
import { cn } from "@/lib/utils";

type Props = {
  categorySlug?: string | null;
  /** `sm` para miniaturas quadradas, `md` para o topo dos cartões. */
  size?: "sm" | "md";
};

/**
 * Ocupa o lugar da fotografia enquanto o negócio não tem nenhuma. Mostra só o
 * ícone da categoria, para nunca parecer uma imagem do próprio negócio.
 */
export function BusinessImagePlaceholder({ categorySlug, size = "md" }: Props) {
  const Icon = (categorySlug && categoryIcons[categorySlug]) || Store;

  return (
    <div
      aria-hidden="true"
      className="flex h-full items-center justify-center bg-brand-placeholder"
    >
      <span
        className={cn(
          "flex items-center justify-center rounded-full bg-white text-brand-primary/85",
          size === "sm" ? "size-12" : "size-19"
        )}
      >
        <Icon
          strokeWidth={1.5}
          className={size === "sm" ? "size-6" : "size-8.5"}
        />
      </span>
    </div>
  );
}
