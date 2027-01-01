import { createBrowserClient } from "@supabase/ssr";

import { DB_SCHEMA } from "@/lib/supabase/config";

export const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  { db: { schema: DB_SCHEMA } }
);
