const socialLinkSettings = {
  whatsapp: "whatsapp_url",
  instagram: "instagram_url",
  facebook: "facebook_url",
  tiktok: "tiktok_url"
};

function isHttpsUrl(value) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

async function loadSocialLinks() {
  let client;
  try {
    client = await window.talourdteSupabaseReady;
  } catch (error) {
    console.error("Impossible de charger les liens sociaux :", error);
    return;
  }
  if (!client) return;

  let result;
  try {
    result = await client
      .from("store_settings")
      .select("whatsapp_url, instagram_url, facebook_url, tiktok_url")
      .eq("id", 1)
      .maybeSingle();
  } catch (error) {
    console.error("Impossible de charger les liens sociaux :", error);
    return;
  }

  const { data, error } = result;
  if (error) {
    console.error("Impossible de charger les liens sociaux :", error);
    return;
  }
  if (!data) return;

  document.querySelectorAll("[data-social-links]").forEach(container => {
    Object.entries(socialLinkSettings).forEach(([social, setting]) => {
      const link = container.querySelector(`[data-social="${social}"]`);
      const url = data[setting];
      if (!link || !url || !isHttpsUrl(url)) {
        if (link && social !== "whatsapp") {
          link.removeAttribute("href");
          link.setAttribute("role", "img");
          link.setAttribute("tabindex", "-1");
        }
        return;
      }
      link.href = url;
      link.removeAttribute("role");
      link.removeAttribute("tabindex");
    });
  });
}

loadSocialLinks();
