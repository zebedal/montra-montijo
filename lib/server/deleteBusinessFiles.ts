import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";

const FOLDERS = ["images", "logo", "campaigns"];
const PAGE_SIZE = 1000;

/**
 * Apaga todos os ficheiros de um negócio já apagado, incluindo os logótipos
 * antigos, que já não constam da base de dados. Uma falha fica só registada: um
 * ficheiro a mais é menos grave do que um negócio que não se consegue apagar.
 */
export async function deleteBusinessFiles(businessId: string) {
  const bucket = supabaseAdmin.storage.from("business-media");

  for (const folder of FOLDERS) {
    const path = `businesses/${businessId}/${folder}`;
    const { data: files, error } = await bucket.list(path, {
      limit: PAGE_SIZE
    });
    const names = (files ?? []).map(({ name }) => `${path}/${name}`);
    const { error: removeError } =
      names.length > 0 ? await bucket.remove(names) : { error: null };

    if (error || removeError) {
      console.error("Ficheiros por apagar no Storage:", {
        path,
        error: error ?? removeError
      });
    }
  }
}
