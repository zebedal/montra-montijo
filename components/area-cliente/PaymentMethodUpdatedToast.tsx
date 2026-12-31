"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

/** Confirma a troca do método de pagamento no regresso da página do Stripe. */
export default function PaymentMethodUpdatedToast() {
  const router = useRouter();
  const pathname = usePathname();
  const updated = useSearchParams().get("payment_method") === "updated";

  useEffect(() => {
    if (!updated) return;

    toast.success(
      "Método de pagamento guardado. As próximas mensalidades passam a ser cobradas nele.",
      { id: "payment-method-updated", position: "top-center" }
    );
    router.replace(pathname, { scroll: false });
  }, [pathname, router, updated]);

  return null;
}
