import type { NextConfig } from "next";

import { TERRA } from "./terra/config";

const SECURITY_HEADERS = [
  // Ninguém pode mostrar o site dentro de outro para enganar quem carrega.
  {
    key: "Content-Security-Policy",
    value:
      "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'"
  },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // A localização fica permitida no próprio site, para o "Perto de mim".
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(self)"
  }
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      {
        // O endereço de cada pedido é a chave para o abrir: não sai daqui.
        source: "/fazer-pedido/:path*",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }]
      }
    ];
  },
  experimental: {
    // Conserva no Router Cache do browser as páginas dinâmicas já visitadas.
    // As mutações que chamam router.refresh() continuam a forçar dados novos.
    staleTimes: {
      dynamic: 300
    }
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: new URL(TERRA.mediaUrl).hostname
      },
      {
        protocol: "https",
        hostname: new URL(TERRA.council.url).hostname,
        pathname: "/**"
      }
    ]
  }
};

export default nextConfig;
