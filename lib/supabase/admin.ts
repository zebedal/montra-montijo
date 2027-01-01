import "server-only";

import { createClient } from "@supabase/supabase-js";

import { DB_SCHEMA } from "@/lib/supabase/config";

export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { db: { schema: DB_SCHEMA } }
);
