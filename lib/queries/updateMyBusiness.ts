import { BusinessFormData } from "../schemas/businessFormSchema";
import { supabase } from "../supabase/client";
import {
  buildBusinessUpdate,
  type BusinessCoordinates
} from "../business-update";

type UpdatedBusiness = {
  id: string;
  name: string;
  slug: string;
};

export async function updateMyBusiness(
  businessId: string,
  data: BusinessFormData,
  logoPath?: string | null,
  coordinates?: BusinessCoordinates | null
): Promise<UpdatedBusiness | null> {
  const {
    data: { user },
    error: userError
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return null;
  }

  const payload = buildBusinessUpdate(data, { logoPath, coordinates });

  const { data: updatedBusiness, error: updateError } = await supabase
    .from("businesses")
    .update(payload)
    .eq("id", businessId)
    .eq("user_id", user.id)
    .select("id, name, slug")
    .single();

  if (updateError) {
    console.error("Erro ao atualizar negócio:", updateError);
    return null;
  }

  /*
   * O que já lá estava só se apaga depois de o novo ficar guardado. Assim, uma
   * falha a meio nunca deixa o negócio sem horários, serviços ou perguntas.
   */
  try {
    await syncLinks(
      "business_specialties",
      "specialty_id",
      businessId,
      data.specialtyIds
    );
    await replaceRows(
      "business_hours",
      "business_id,day,period_order",
      businessId,
      getHourRows(data)
    );
    await replaceRows(
      "business_faqs",
      "business_id,position",
      businessId,
      data.faqs.map((faq, index) => ({
        question: faq.question.trim(),
        answer: faq.answer.trim(),
        position: index
      }))
    );
    await replaceRows(
      "business_services",
      "business_id,position",
      businessId,
      data.services.map((service, index) => ({
        name: service.name.trim(),
        description: service.description.trim() || null,
        price_type: service.priceType,
        price:
          service.priceType === "none" || service.priceType === "quote"
            ? null
            : Number(service.price.replace(",", ".")),
        position: index
      }))
    );
    await syncLinks(
      "business_service_areas",
      "area_slug",
      businessId,
      data.servesAtCustomerLocation ? data.serviceAreas : []
    );
  } catch (error) {
    console.error("Erro ao guardar os detalhes do negócio:", error);
    return null;
  }

  return updatedBusiness;
}

type HourRow = {
  day: string;
  open_time: string | null;
  close_time: string | null;
  is_closed: boolean;
  period_order: number;
};

function getHourRows(data: BusinessFormData): HourRow[] {
  if (data.is24Hours) return [];

  return (data.openingHours ?? []).flatMap((hour): HourRow[] =>
    hour.closed
      ? [
          {
            day: hour.day,
            open_time: null,
            close_time: null,
            is_closed: true,
            period_order: 0
          }
        ]
      : hour.periods.map((period, periodOrder) => ({
          day: hour.day,
          open_time: period.open,
          close_time: period.close,
          is_closed: false,
          period_order: periodOrder
        }))
  );
}

/** Grava as linhas por cima das que ocupam o mesmo lugar e apaga as que sobram. */
async function replaceRows(
  table: "business_hours" | "business_faqs" | "business_services",
  uniqueColumns: string,
  businessId: string,
  rows: Record<string, unknown>[]
) {
  let savedIds: string[] = [];

  if (rows.length > 0) {
    const { data: saved, error } = await supabase
      .from(table)
      .upsert(
        rows.map((row) => ({ ...row, business_id: businessId })),
        { onConflict: uniqueColumns }
      )
      .select("id");

    if (error) throw error;
    savedIds = saved.map(({ id }) => id as string);
  }

  let removal = supabase.from(table).delete().eq("business_id", businessId);

  if (savedIds.length > 0) {
    removal = removal.not("id", "in", `(${savedIds.join(",")})`);
  }

  const { error } = await removal;
  if (error) throw error;
}

/**
 * Mexe só no que mudou. As especialidades retiradas saem primeiro, porque a
 * base de dados recusa uma quinta.
 */
async function syncLinks(
  table: "business_specialties" | "business_service_areas",
  column: "specialty_id" | "area_slug",
  businessId: string,
  values: string[]
) {
  const { data: rows, error: readError } = await supabase
    .from(table)
    .select(column)
    .eq("business_id", businessId);

  if (readError) throw readError;

  const current = (rows as unknown as Record<string, string>[]).map(
    (row) => row[column]
  );
  const removed = current.filter((value) => !values.includes(value));
  const added = values.filter((value) => !current.includes(value));

  if (removed.length > 0) {
    const { error } = await supabase
      .from(table)
      .delete()
      .eq("business_id", businessId)
      .in(column, removed);

    if (error) throw error;
  }

  if (added.length > 0) {
    const { error } = await supabase
      .from(table)
      .insert(
        added.map((value) => ({ business_id: businessId, [column]: value }))
      );

    if (error) throw error;
  }
}
