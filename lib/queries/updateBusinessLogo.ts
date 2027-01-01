import { optimizeImage } from "../helpers";
import { uploadFile } from "../supabase/upload";
import { MEDIA_BUCKET } from "@/lib/supabase/config";

export async function uploadBusinessLogo(
  businessId: string,
  logo: File
): Promise<string> {
  const optimizedLogo = await optimizeImage(logo);

  const uploaded = await uploadFile(
    optimizedLogo,
    MEDIA_BUCKET,
    `businesses/${businessId}/logo`
  );

  return uploaded.path;
}
