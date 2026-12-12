// Koios preprod base URL. The public site (`just site`) sets VITE_KOIOS_URL to
// "/api/koios", a same-origin proxy (functions/api/koios), because Koios does
// not answer browsers from that origin. Local dev talks to Koios directly.
export const KOIOS_BASE: string =
  (import.meta.env.VITE_KOIOS_URL as string | undefined) || "https://preprod.koios.rest/api/v1";
