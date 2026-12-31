/** Só aparece fora do site público, onde os pedidos são de experiência. */
export default function PreviewNotice() {
  return (
    <p className="bg-amber-200 px-4 py-2 text-center text-sm font-medium text-amber-950">
      Versão de teste. O pedido fica só neste browser: não é gravado nem enviado
      a nenhum negócio.
    </p>
  );
}
