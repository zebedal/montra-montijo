import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getClientAreaLoginPath, needsLogin } from "@/lib/auth/client-area-access";
import { DB_SCHEMA } from "@/lib/supabase/config";

/**
 * Renova a sessão na área de cliente e, sem sessão, envia para o login com o
 * regresso à página pedida (por exemplo, a partir do email de um orçamento).
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      db: { schema: DB_SCHEMA },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        }
      }
    }
  );

  const { error } = await supabase.auth.getUser();

  if (needsLogin(error)) {
    const { pathname, search } = request.nextUrl;
    const redirect = NextResponse.redirect(
      new URL(getClientAreaLoginPath(pathname, search), request.url)
    );

    // Inclui a remoção dos cookies de uma sessão que deixou de ser válida.
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));

    return redirect;
  }

  return response;
}

export const config = {
  matcher: ["/area-cliente/:path*"]
};
