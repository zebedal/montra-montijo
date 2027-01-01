import {
  geocodeFirstMatchingAddress,
  getPlaceNameForGeocoding,
  getStreetForGeocoding,
  getStreetNumberForGeocoding
} from "@/lib/geocoding";
import { isBusinessLocality } from "@/lib/business-localities";
import { getPlaceIn } from "@/lib/neighbours";
import { TERRA } from "@/lib/terra";

type AddressRequest = {
  street?: string;
  number?: string;
  postalCode?: string;
  city?: string;
};

export async function POST(request: Request) {
  let body: AddressRequest;

  try {
    body = (await request.json()) as AddressRequest;
  } catch {
    return Response.json({ error: "Pedido inválido." }, { status: 400 });
  }

  const street = body.street?.trim();
  const number = body.number?.trim();
  const postalCode = body.postalCode?.trim();
  const city = body.city?.trim() ?? TERRA.name;

  if (
    !street ||
    !/^\d{4}-\d{3}$/.test(postalCode ?? "") ||
    !isBusinessLocality(city)
  ) {
    return Response.json(
      { error: "Preencha uma rua e um código postal válidos." },
      { status: 400 }
    );
  }

  try {
    const streetNumber = number ? getStreetNumberForGeocoding(number) : "";
    const searchableStreet = getStreetForGeocoding(street);
    const placeName = getPlaceNameForGeocoding(street);
    const result = await geocodeFirstMatchingAddress([
      [
        [searchableStreet, streetNumber].filter(Boolean).join(" "),
        postalCode,
        city,
        "Portugal"
      ]
        .filter(Boolean)
        .join(", "),
      [placeName, postalCode, city, "Portugal"].filter(Boolean).join(", "),
      [placeName, city, "Portugal"].filter(Boolean).join(", ")
    ]);

    if (!result) {
      return Response.json(
        {
          error:
            `Não encontrámos esta morada ${getPlaceIn(city)}. Confirme a rua e o código postal.`
        },
        { status: 404 }
      );
    }

    return Response.json({
      ...result,
      displayName: [
        [street, number].filter(Boolean).join(" "),
        postalCode,
        city
      ]
        .filter(Boolean)
        .join(", ")
    });
  } catch (error) {
    console.error("Erro ao validar morada:", error);

    return Response.json(
      { error: "Não foi possível validar a morada. Tente novamente." },
      { status: 502 }
    );
  }
}
