import { TERRA } from "@/lib/terra";

export type MobileApp = {
  id: string;
  androidFingerprints: readonly string[];
  appleTeamId: string;
};

const MOBILE_APP: MobileApp = TERRA.mobileApp;

/** Por onde o Google volta à app. Tem de estar autorizado no Supabase. */
export const APP_RETURN_PATH = "/app/google";

export function getAndroidAssociation(app = MOBILE_APP) {
  if (app.androidFingerprints.length === 0) return null;
  return [
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: app.id,
        sha256_cert_fingerprints: app.androidFingerprints
      }
    }
  ];
}

export function getAppleAssociation(app = MOBILE_APP) {
  if (!app.appleTeamId) return null;
  const appId = `${app.appleTeamId}.${app.id}`;
  return {
    applinks: {
      details: [{ appIDs: [appId], components: [{ "/": APP_RETURN_PATH }] }]
    },
    webcredentials: { apps: [appId] }
  };
}

/** Abre só a app com este identificador, mesmo que outra peça o mesmo endereço. */
export function getAndroidReturnUrl(url: URL) {
  return `intent://${url.host}${APP_RETURN_PATH}${url.search}#Intent;scheme=https;package=${MOBILE_APP.id};end`;
}
