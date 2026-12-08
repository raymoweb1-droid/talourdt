const productDetail = document.querySelector(".product-detail");
const siteOrigin = "https://talourdt.com";

function updateProductSeo(product, imageUrl) {
  const productUrl = new URL(`/products/${encodeURIComponent(product.slug)}`, siteOrigin).href;
  const description = String(product.description || "Découvrez ce produit de beauté Talourdte inspiré par la rose marocaine.")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
  const title = `${product.name} — Talourdte`;

  document.title = title;
  document.querySelector('meta[name="description"]').content = description;
  document.querySelector('link[rel="canonical"]').href = productUrl;
  document.querySelector('meta[property="og:title"]').content = title;
  document.querySelector('meta[property="og:description"]').content = description;
  document.querySelector('meta[property="og:url"]').content = productUrl;
  document.querySelector('meta[property="og:image"]').content = imageUrl;
  document.querySelector('meta[name="twitter:title"]').content = title;
  document.querySelector('meta[name="twitter:description"]').content = description;
  document.querySelector('meta[name="twitter:image"]').content = imageUrl;

  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description,
    image: product.image_urls?.length ? product.image_urls : [imageUrl],
    sku: product.slug,
    brand: { "@type": "Brand", name: "Talourdte" },
    offers: {
      "@type": "Offer",
      url: productUrl,
      priceCurrency: "MAD",
      price: Number(product.price).toFixed(2),
      seller: { "@type": "Organization", name: "Talourdte" }
    }
  };
  document.querySelector("#product-json-ld").textContent = JSON.stringify(productSchema);
}

function showProductMessage(title, text) {
  productDetail.replaceChildren();
  const message = document.createElement("div");
  message.className = "page-not-found";
  const heading = document.createElement("h1");
  heading.textContent = title;
  const description = document.createElement("p");
  description.className = "form-message";
  description.textContent = text;
  const link = document.createElement("a");
  link.className = "button button-purple";
  link.href = "/#produits";
  link.textContent = "Voir la boutique";
  message.append(heading, description, link);
  productDetail.append(message);
}

async function loadProduct() {
  const pathMatch = window.location.pathname.match(/^\/products\/([^/]+)\/?$/);
  const slug = pathMatch
    ? decodeURIComponent(pathMatch[1])
    : new URLSearchParams(window.location.search).get("product");
  if (!slug) {
    showProductMessage("Produit introuvable", "Choisissez un produit dans la boutique.");
    return;
  }
  const client = await window.talourdteSupabaseReady;
  if (!client) {
    showProductMessage("Configuration nécessaire", window.TALOURDTE_SUPABASE_ERROR || "Supabase n’est pas configuré.");
    return;
  }

  const { data: product, error } = await client
    .from("products")
    .select("id, slug, name, description, category, price, image_url, image_urls")
    .eq("slug", slug)
    .eq("active", true)
    .maybeSingle();

  if (error) {
    console.error("Erreur de chargement du produit :", error);
    showProductMessage("Impossible de charger le produit", error.message);
    return;
  }
  if (!product) {
    showProductMessage("Produit introuvable", "Ce produit n’est plus disponible.");
    return;
  }

  const image = document.querySelector(".detail-image");
  const imageUrls = Array.isArray(product.image_urls)
    ? product.image_urls.filter(url => typeof url === "string" && url.startsWith("https://"))
    : [];
  if (product.image_url && !imageUrls.includes(product.image_url)) imageUrls.unshift(product.image_url);
  const productImages = [...new Set(imageUrls)].slice(0, 4);
  image.src = productImages[0] || product.image_url;
  image.alt = product.name;
  updateProductSeo({ ...product, image_urls: productImages }, image.src);
  const thumbnails = document.querySelector(".product-image-thumbnails");
  thumbnails.replaceChildren();
  thumbnails.hidden = productImages.length < 2;
  productImages.forEach((imageUrl, index) => {
    const thumbnail = document.createElement("button");
    thumbnail.className = "product-image-thumbnail";
    thumbnail.type = "button";
    thumbnail.setAttribute("aria-label", `Afficher l’image ${index + 1}`);
    thumbnail.setAttribute("aria-pressed", String(index === 0));
    const thumbnailImage = document.createElement("img");
    thumbnailImage.src = imageUrl;
    thumbnailImage.alt = "";
    thumbnail.append(thumbnailImage);
    thumbnail.addEventListener("click", () => {
      image.src = imageUrl;
      thumbnails.querySelectorAll(".product-image-thumbnail").forEach((button, buttonIndex) => {
        button.setAttribute("aria-pressed", String(buttonIndex === index));
      });
    });
    thumbnails.append(thumbnail);
  });
  document.querySelector(".detail-category").textContent = product.category;
  document.querySelector(".detail-name").textContent = product.name;
  document.querySelector(".detail-price").textContent = `${product.price} DH`;
  document.querySelector(".detail-description").textContent = product.description;

  document.querySelector(".add-product-form").addEventListener("submit", event => {
    event.preventDefault();
    if (!event.currentTarget.reportValidity()) return;
    const quantity = Number(new FormData(event.currentTarget).get("quantity"));
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      document.querySelector(".form-message").textContent = "Veuillez saisir une quantité valide.";
      return;
    }
    try {
      window.TalourdteCart.add({
        id: product.id,
        name: product.name,
        price: Number(product.price),
        image: product.image_url
      }, quantity);
    } catch (error) {
      document.querySelector(".form-message").textContent = error.message;
      return;
    }
    document.querySelector(".form-message").textContent = `${quantity} article${quantity > 1 ? "s" : ""} ajouté${quantity > 1 ? "s" : ""} au panier.`;
  });
}

loadProduct().catch(error => {
  console.error("Erreur inattendue pendant le chargement du produit :", error);
  showProductMessage("Erreur de connexion", "Le produit n’a pas pu être chargé. Réessayez dans quelques instants.");
});
