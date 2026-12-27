import { getTranslations } from "next-intl/server";

export default async function OfflinePage() {
  const t = await getTranslations("Planner");
  return (
    <main dir="rtl" style={{ minHeight: "100dvh", display: "grid", placeContent: "center", padding: 24, textAlign: "center", fontFamily: "Plex, Tahoma, sans-serif", color: "#26372b", background: "#f7f7f1" }}>
      <h1>{t("offline")}</h1>
      <p>{t("offlineText")}</p>
    </main>
  );
}
