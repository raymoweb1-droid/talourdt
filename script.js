const productGrid = document.querySelector(".product-grid");
const noResults = document.querySelector(".no-results");
const storeMessage = document.querySelector(".store-message");
const searchPanel = document.querySelector(".search-panel");
const searchInput = document.querySelector("#site-search");
const cartDrawer = document.querySelector(".cart-drawer");
const cartOverlay = document.querySelector(".cart-overlay");
const cartItems = document.querySelector(".cart-items");
const cartTotal = document.querySelector(".cart-total");
const drawerCount = document.querySelector(".drawer-count");
const subtotal = document.querySelector(".cart-subtotal strong");
const toast = document.querySelector(".toast");
const collectionTitles = {
  boutique: "Boutique",
  "soins-de-la-peau": "Soins peau",
  beaute: "Beauté",
  pack: "Pack"
};
const collectionCards = [...document.querySelectorAll(".category-card")];
let activeCollection = "boutique";
let products = [];
let cart = new Map(window.TalourdteCart.read().map(item => [item.id, item]));
let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2300);
}

function productCollection(product) {
  if (product.category === "Pack") return "pack";
  if (product.category === "Beauté") return "beaute";
  return "soins-de-la-peau";
}

function createProductCard(product) {
  const card = document.createElement("article");
  card.className = "product-card";
  const photo = document.createElement("div");
  photo.className = "product-photo";

  const imageLink = document.createElement("a");
  imageLink.href = `product.html?product=${encodeURIComponent(product.slug)}`;
  imageLink.setAttribute("aria-label", `Voir ${product.name}`);
  const image = document.createElement("img");
  image.src = product.image_url;
  image.alt = product.name;
  image.loading = "lazy";
  imageLink.append(image);

  const tag = document.createElement("span");
  tag.className = "product-tag";
  tag.textContent = product.category.toLocaleUpperCase("fr");
  const favorite = document.createElement("button");
  favorite.className = "favorite-button";
  favorite.type = "button";
  favorite.setAttribute("aria-label", `Ajouter ${product.name} aux favoris`);
  favorite.setAttribute("aria-pressed", "false");
  favorite.textContent = "♡";
  photo.append(imageLink, tag, favorite);

  const info = document.createElement("div");
  info.className = "product-info";
  const category = document.createElement("p");
  category.className = "product-category";
  category.textContent = `${product.category.toLocaleUpperCase("fr")} · SOIN À LA ROSE`;
  const heading = document.createElement("h3");
  const titleLink = document.createElement("a");
  titleLink.href = imageLink.href;
  titleLink.textContent = product.name;
  heading.append(titleLink);

  const bottom = document.createElement("div");
  bottom.className = "product-bottom";
  const price = document.createElement("span");
  price.className = "price";
  price.append(document.createTextNode(`${product.price} `));
  const currency = document.createElement("small");
  currency.textContent = "DH";
  price.append(currency);
  const addButton = document.createElement("button");
  addButton.className = "add-button";
  addButton.type = "button";
  addButton.setAttribute("aria-label", `Ajouter ${product.name} au panier`);
  addButton.append(document.createTextNode("Ajouter au panier "));
  const plus = document.createElement("span");
  plus.setAttribute("aria-hidden", "true");
  plus.textContent = "+";
  addButton.append(plus);
  bottom.append(price, addButton);
  info.append(category, heading, bottom);
  card.append(photo, info);
  card.dataset.productId = product.id;
  card.dataset.name = product.name;
  card.dataset.category = product.category;
  card.dataset.collection = productCollection(product);
  return card;
}

function renderProducts() {
  const query = searchInput.value.trim().toLocaleLowerCase("fr");
  const visibleProducts = products.filter(product => {
    const inCollection = activeCollection === "boutique" || productCollection(product) === activeCollection;
    const searchable = `${product.name} ${product.category} ${product.description}`.toLocaleLowerCase("fr");
    return inCollection && (!query || searchable.includes(query));
  });

  productGrid.replaceChildren(...visibleProducts.map(createProductCard));
  productGrid.hidden = false;
  noResults.hidden = visibleProducts.length > 0;
  document.querySelector(".product-count").textContent = `${visibleProducts.length} produit${visibleProducts.length > 1 ? "s" : ""}`;
  document.querySelector(".product-section-title").textContent = collectionTitles[activeCollection];
}

function createCartItem(item, id) {
  const row = document.createElement("article");
  row.className = "cart-item";
  row.dataset.id = id;
  const image = document.createElement("img");
  image.src = item.image;
  image.alt = "";

  const details = document.createElement("div");
  const name = document.createElement("h3");
  name.textContent = item.name;
  const price = document.createElement("p");
  price.textContent = `${item.price} DH`;
  const quantity = document.createElement("div");
  quantity.className = "cart-item-quantity";

  const decrease = document.createElement("button");
  decrease.type = "button";
  decrease.dataset.action = "decrease";
  decrease.setAttribute("aria-label", "Diminuer la quantité");
  decrease.textContent = "−";
  const count = document.createElement("span");
  count.textContent = item.quantity;
  const increase = document.createElement("button");
  increase.type = "button";
  increase.dataset.action = "increase";
  increase.setAttribute("aria-label", "Augmenter la quantité");
  increase.textContent = "+";
  quantity.append(decrease, count, increase);
  details.append(name, price, quantity);

  const remove = document.createElement("button");
  remove.className = "remove-item";
  remove.type = "button";
  remove.dataset.action = "remove";
  remove.setAttribute("aria-label", `Supprimer ${item.name}`);
  remove.textContent = "×";
  row.append(image, details, remove);
  return row;
}

function renderCart(persist = true) {
  const items = [...cart.values()];
  const quantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const total = window.TalourdteCart.total(items);
  cartTotal.textContent = `${total} DH`;
  drawerCount.textContent = quantity;
  subtotal.textContent = `${total} DH`;
  cartItems.replaceChildren();

  if (!quantity) {
    const empty = document.createElement("p");
    empty.className = "empty-cart";
    empty.append("Votre panier est encore vide.", document.createElement("br"), "Et si on prenait soin de vous ?");
    cartItems.append(empty);
  } else {
    items.forEach(item => cartItems.append(createCartItem(item, item.id)));
  }
  if (persist) window.TalourdteCart.save(items);
}

function openCart() {
  cartDrawer.classList.add("open");
  cartDrawer.setAttribute("aria-hidden", "false");
  cartOverlay.hidden = false;
  document.querySelector(".cart-close").focus();
}

function closeCart() {
  cartDrawer.classList.remove("open");
  cartDrawer.setAttribute("aria-hidden", "true");
  cartOverlay.hidden = true;
  document.querySelector(".cart-toggle").focus();
}

productGrid.addEventListener("click", event => {
  const favoriteButton = event.target.closest(".favorite-button");
  if (favoriteButton) {
    const selected = favoriteButton.getAttribute("aria-pressed") !== "true";
    favoriteButton.setAttribute("aria-pressed", String(selected));
    favoriteButton.textContent = selected ? "♥" : "♡";
    if (selected) showToast("Ajouté à vos favoris");
    return;
  }

  const addButton = event.target.closest(".add-button");
  if (!addButton) return;
  const card = addButton.closest(".product-card");
  const product = products.find(item => item.id === card.dataset.productId);
  if (!product) return;
  const existing = cart.get(product.id);
  const item = existing || {
    id: product.id,
    name: product.name,
    price: Number(product.price),
    image: product.image_url,
    quantity: 0
  };
  item.quantity += 1;
  cart.set(item.id, item);
  renderCart();
  showToast(`${item.name} ajouté au panier`);
});

document.querySelector(".cart-toggle").addEventListener("click", openCart);
document.querySelector(".cart-close").addEventListener("click", closeCart);
cartOverlay.addEventListener("click", closeCart);
cartItems.addEventListener("click", event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const row = button.closest(".cart-item");
  const item = cart.get(row.dataset.id);
  if (!item) return;
  if (button.dataset.action === "increase" && item.quantity >= 100) {
    showToast("La quantité maximale par produit est de 100");
    return;
  }
  if (button.dataset.action === "increase") item.quantity += 1;
  if (button.dataset.action === "decrease") item.quantity -= 1;
  if (button.dataset.action === "remove" || item.quantity <= 0) cart.delete(row.dataset.id);
  renderCart();
});

searchPanel.addEventListener("submit", event => {
  event.preventDefault();
  renderProducts();
  searchPanel.classList.remove("open");
});
document.querySelector(".search-toggle").addEventListener("click", () => {
  searchPanel.classList.toggle("open");
  if (searchPanel.classList.contains("open")) searchInput.focus();
});
searchInput.addEventListener("input", renderProducts);

document.querySelectorAll(".category-card, .text-link[data-collection]").forEach(link => {
  link.addEventListener("click", () => {
    activeCollection = link.dataset.collection;
    collectionCards.forEach(card => {
      const selected = card.dataset.collection === activeCollection;
      card.classList.toggle("active", selected);
      if (selected) card.setAttribute("aria-current", "true");
      else card.removeAttribute("aria-current");
    });
    renderProducts();
  });
});

const menuToggle = document.querySelector(".menu-toggle");
const mainNav = document.querySelector(".main-nav");
menuToggle.addEventListener("click", () => {
  const expanded = menuToggle.getAttribute("aria-expanded") !== "true";
  menuToggle.setAttribute("aria-expanded", String(expanded));
  mainNav.classList.toggle("open", expanded);
});
mainNav.querySelectorAll("a").forEach(link => {
  link.addEventListener("click", () => {
    mainNav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  });
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape" && cartDrawer.classList.contains("open")) closeCart();
  if (event.key === "Escape" && mainNav.classList.contains("open")) {
    mainNav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  }
});

const heroImage = document.querySelector(".hero-image");
const heroImages = [
  "https://cdn.youcan.shop/stores/0630bb88f8f410bb4aa538e11835d148/products/eOXlZOkXTL8CouxK3wLH0PDQApPstCweD3sT0DQG.webp",
  "https://cdn.youcan.shop/stores/0630bb88f8f410bb4aa538e11835d148/products/i9tdbkAktHr0eByfYtRoE6SHmmZ6z6hfmXKfglcH.webp"
];
const heroDots = [...document.querySelectorAll(".hero-dot")];
heroDots.forEach((dot, index) => dot.addEventListener("click", () => {
  heroImage.src = heroImages[index % heroImages.length];
  heroDots.forEach((item, dotIndex) => item.classList.toggle("selected", dotIndex === index));
}));

window.addEventListener("storage", event => {
  if (event.key !== "talourdte-cart") return;
  cart = new Map(window.TalourdteCart.read().map(item => [item.id, item]));
  renderCart(false);
});
renderCart();

async function loadProducts() {
  const client = await window.talourdteSupabaseReady;
  if (!client) {
    storeMessage.textContent = window.TALOURDTE_SUPABASE_ERROR || "Supabase n’est pas configuré.";
    return;
  }

  storeMessage.textContent = "Chargement des produits…";
  const { data, error } = await client
    .from("products")
    .select("id, slug, name, description, category, price, image_url")
    .eq("active", true)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    console.error("Erreur de chargement des produits :", error);
    storeMessage.textContent = `Impossible de charger les produits : ${error.message}`;
    return;
  }

  products = data || [];
  storeMessage.textContent = products.length ? "" : "Aucun produit actif pour le moment.";
  renderProducts();
}

loadProducts().catch(error => {
  console.error("Erreur inattendue pendant le chargement des produits :", error);
  storeMessage.textContent = "Une erreur de connexion empêche le chargement des produits.";
});
