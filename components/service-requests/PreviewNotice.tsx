import { isServiceRequestTest } from "@/lib/service-request";

/** Só aparece fora do site público, onde os pedidos são de experiência. */
export default function PreviewNotice() {
  if (!isServiceRequestTest()) return null;

  return (
    <p className="border-b bg-white px-4 py-2 text-center text-sm text-muted-foreground">
      Versão de teste. O pedido fica guardado 7 dias, mas nenhum negócio é
      avisado.
    </p>
  );
}
