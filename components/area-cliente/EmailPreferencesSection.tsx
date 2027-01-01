"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Mail } from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

type Props = {
  initialEnabled: boolean;
};

export default function EmailPreferencesSection({ initialEnabled }: Props) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(initialEnabled);
  const [isSaving, setIsSaving] = useState(false);

  async function handleChange(nextEnabled: boolean) {
    setEnabled(nextEnabled);
    setIsSaving(true);

    try {
      const response = await fetch("/api/email-preferences/monthly-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: nextEnabled })
      });

      if (!response.ok) {
        const result = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;

        setEnabled(!nextEnabled);
        toast.error("Não foi possível guardar a alteração.", {
          position: "top-center",
          description: result?.error ?? "Tente novamente dentro de momentos."
        });

        return;
      }

      toast.success(
        nextEnabled
          ? "Vai voltar a receber os relatórios mensais."
          : "Deixa de receber os relatórios mensais.",
        { position: "top-center" }
      );
      router.refresh();
    } catch {
      setEnabled(!nextEnabled);
      toast.error("Não foi possível guardar a alteração.", {
        position: "top-center",
        description: "Verifique a ligação à internet e tente novamente."
      });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10">
            <Mail className="h-5 w-5 text-primary" />
          </div>

          <div className="space-y-1">
            <CardTitle>Emails</CardTitle>

            <p className="text-sm leading-6 text-muted-foreground">
              Os avisos sobre pagamentos, pedidos e a sua conta são sempre
              enviados.
            </p>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <div className="flex items-center justify-between gap-4 rounded-xl border bg-muted/20 p-5">
          <div>
            <Label htmlFor="monthly-reports" className="text-base font-medium">
              Receber relatórios mensais
            </Label>

            <p
              id="monthly-reports-description"
              className="mt-1 text-sm leading-6 text-muted-foreground"
            >
              Um resumo das visitas e dos contactos dos seus negócios. Inclui
              também o lembrete para completar a página.
            </p>
          </div>

          <Switch
            id="monthly-reports"
            aria-describedby="monthly-reports-description"
            checked={enabled}
            disabled={isSaving}
            onCheckedChange={handleChange}
          />
        </div>
      </CardContent>
    </Card>
  );
}
