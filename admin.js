const adminMessage = document.querySelector(".admin-message");
const loginSection = document.querySelector(".admin-login");
const loginForm = document.querySelector("#admin-login-form");
const workspace = document.querySelector(".admin-workspace");
const productForm = document.querySelector(".admin-product-form");
const settingsForm = document.querySelector(".admin-settings-form");
const credentialsForm = document.querySelector(".admin-credentials-form");
const currentAdminEmail = document.querySelector("#admin-current-email");
const productList = document.querySelector(".admin-product-list");
const orderList = document.querySelector(".admin-order-list");
const orderFilter = document.querySelector("#order-status-filter");
const orderCount = document.querySelector(".admin-order-count");
const printTicket = document.querySelector("#admin-print-ticket");
const totalProductsMetric = document.querySelector("#admin-total-products");
const activeProductsMetric = document.querySelector("#admin-active-products");
const newOrdersMetric = document.querySelector("#admin-new-orders");
const productImagePreviewList = document.querySelector(".admin-image-preview-list");
const productImagePreviewEmpty = document.querySelector(".admin-image-preview-empty");
const productImageFileInput = productForm.elements.image_files;
const productImageTypes = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/avif", "avif"]
]);
const maxProductImageSize = 5 * 1024 * 1024;
const maxProductImages = 4;
let productImageObjectUrls = [];
let existingProductImageUrls = [];
let selectedProductImageFiles = [];
const ordersById = new Map();
let currentAdminEmailValue = "";
const productStatuses = {
  new: "Nouvelle",
  confirmed: "Confirmée",
  preparing: "En préparation",
  shipped: "Expédiée",
  delivered: "Livrée",
  cancelled: "Annulée"
};
let adminClient;

function showAdminMessage(message, isError = false) {
  adminMessage.textContent = message;
  adminMessage.classList.toggle("error", isError);
}

function slugify(value) {
  return value.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function setAuthenticated(visible) {
  loginSection.hidden = visible;
  workspace.hidden = !visible;
}

async function loadProducts() {
  const { data, error } = await adminClient
    .from("products")
    .select("id, slug, name, category, price, image_url, image_urls, description, active, sort_order")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    console.error("Erreur de chargement des produits :", error);
    showAdminMessage(`Impossible de charger les produits : ${error.message}`, true);
    return;
  }

  totalProductsMetric.textContent = String(data.length);
  activeProductsMetric.textContent = String(data.filter(product => product.active).length);
  productList.replaceChildren();
  data.forEach(product => {
    const row = document.createElement("article");
    row.className = "admin-product-row";
    const image = document.createElement("img");
    image.src = product.image_url;
    image.alt = "";
    const details = document.createElement("div");
    const name = document.createElement("h3");
    name.textContent = product.name;
    const meta = document.createElement("p");
    meta.textContent = `${product.category} · ${product.price} DH · ${product.active ? "Actif" : "Masqué"}`;
    details.append(name, meta);
    const actions = document.createElement("div");
    actions.className = "admin-row-actions";
    const edit = document.createElement("button");
    edit.className = "button admin-edit-product";
    edit.type = "button";
    edit.dataset.id = product.id;
    edit.textContent = "Modifier";
    const toggle = document.createElement("button");
    toggle.className = "button admin-toggle-product";
    toggle.type = "button";
    toggle.dataset.id = product.id;
    toggle.dataset.active = String(product.active);
    toggle.textContent = product.active ? "Masquer" : "Publier";
    actions.append(edit, toggle);
    row.append(image, details, actions);
    productList.append(row);
  });
}

async function loadStoreSettings() {
  const { data, error } = await adminClient
    .from("store_settings")
    .select("whatsapp_url, instagram_url, facebook_url, tiktok_url")
    .eq("id", 1)
    .maybeSingle();

  if (error) {
    console.error("Erreur de chargement des liens sociaux :", error);
    showAdminMessage(`Impossible de charger les liens sociaux : ${error.message}`, true);
    return;
  }

  settingsForm.elements.whatsapp_url.value = data?.whatsapp_url || "https://wa.me/212702403971";
  settingsForm.elements.instagram_url.value = data?.instagram_url || "";
  settingsForm.elements.facebook_url.value = data?.facebook_url || "";
  settingsForm.elements.tiktok_url.value = data?.tiktok_url || "";
}

function editProduct(product) {
  productForm.hidden = false;
  productImageFileInput.value = "";
  selectedProductImageFiles = [];
  existingProductImageUrls = getProductImageUrls(product);
  productForm.elements.id.value = product.id;
  productForm.elements.name.value = product.name;
  productForm.elements.slug.value = product.slug;
  productForm.elements.category.value = product.category;
  productForm.elements.price.value = product.price;
  productForm.elements.image_url.value = existingProductImageUrls[0] || product.image_url;
  productForm.elements.description.value = product.description;
  productForm.elements.active.checked = product.active;
  document.querySelector(".product-form-title").textContent = "Modifier le produit";
  document.querySelector(".admin-product-form-description").textContent = "Modifiez les informations et l’affichage de ce produit dans votre boutique.";
  document.querySelector(".admin-save-product").textContent = "Enregistrer les modifications";
  updateProductImagePreview();
  productForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

function getProductImageUrls(product) {
  const imageUrls = Array.isArray(product.image_urls)
    ? product.image_urls.filter(url => typeof url === "string" && url.startsWith("https://"))
    : [];
  if (typeof product.image_url === "string" && product.image_url.startsWith("https://")) {
    imageUrls.unshift(product.image_url);
  }
  return [...new Set(imageUrls)].slice(0, maxProductImages);
}

function updateProductImagePreview() {
  productImageObjectUrls.forEach(objectUrl => URL.revokeObjectURL(objectUrl));
  productImageObjectUrls = [];
  productImagePreviewList.replaceChildren();

  const imageFiles = selectedProductImageFiles;
  const previewItems = imageFiles.length
    ? imageFiles.map(file => ({ file, label: file.name }))
    : existingProductImageUrls.map((url, index) => ({ url, label: `Image ${index + 1}` }));

  productImagePreviewEmpty.hidden = previewItems.length > 0;
  previewItems.forEach(item => {
    const card = document.createElement("div");
    card.className = "admin-image-preview-item";
    const image = document.createElement("img");
    image.className = "admin-product-image-preview";
    image.alt = item.file ? item.file.name : item.label;
    if (item.file) {
      const objectUrl = URL.createObjectURL(item.file);
      productImageObjectUrls.push(objectUrl);
      image.src = objectUrl;
    } else {
      image.src = item.url;
    }

    const caption = document.createElement("span");
    caption.className = "admin-image-preview-caption";
    caption.textContent = item.label;
    card.append(image, caption);

    if (item.file) {
      const removeButton = document.createElement("button");
      removeButton.className = "admin-remove-product-image";
      removeButton.type = "button";
      removeButton.textContent = "Retirer";
      removeButton.setAttribute("aria-label", `Retirer ${item.file.name}`);
      removeButton.addEventListener("click", () => {
        selectedProductImageFiles = selectedProductImageFiles.filter(file => file !== item.file);
        productImageFileInput.value = "";
        updateProductImagePreview();
      });
      card.append(removeButton);
    }
    productImagePreviewList.append(card);
  });
}

productImageFileInput.addEventListener("change", () => {
  const newImageFiles = Array.from(productImageFileInput.files);
  if (!newImageFiles.length) return;
  const imageFiles = [...selectedProductImageFiles, ...newImageFiles];
  if (imageFiles.length > maxProductImages) {
    productImageFileInput.value = "";
    updateProductImagePreview();
    showAdminMessage("Vous pouvez choisir jusqu’à 4 images.", true);
    return;
  }
  if (imageFiles.some(imageFile => !productImageTypes.has(imageFile.type))) {
    productImageFileInput.value = "";
    updateProductImagePreview();
    showAdminMessage("Choisissez uniquement des images JPEG, PNG, WebP ou AVIF.", true);
    return;
  }
  if (imageFiles.some(imageFile => imageFile.size > maxProductImageSize)) {
    productImageFileInput.value = "";
    updateProductImagePreview();
    showAdminMessage("Chaque image doit faire 5 Mo maximum.", true);
    return;
  }
  selectedProductImageFiles = imageFiles;
  productImageFileInput.value = "";
  updateProductImagePreview();
});

async function loadOrders() {
  let query = adminClient
    .from("orders")
    .select("id, customer_name, phone, delivery_address, status, total, created_at, order_items(id, product_name, unit_price, quantity)")
    .order("created_at", { ascending: false });
  if (orderFilter.value) query = query.eq("status", orderFilter.value);
  const [ordersResult, newOrdersResult] = await Promise.all([
    query,
    adminClient.from("orders").select("id", { count: "exact", head: true }).eq("status", "new")
  ]);
  const { data, error } = ordersResult;

  if (newOrdersResult.error) {
    console.error("Erreur de comptage des nouvelles commandes :", newOrdersResult.error);
    newOrdersMetric.textContent = "—";
    showAdminMessage(`Impossible de compter les nouvelles commandes : ${newOrdersResult.error.message}`, true);
  } else {
    newOrdersMetric.textContent = String(newOrdersResult.count ?? 0);
  }

  if (error) {
    console.error("Erreur de chargement des commandes :", error);
    showAdminMessage(`Impossible de charger les commandes : ${error.message}`, true);
    return;
  }

  orderList.replaceChildren();
  ordersById.clear();
  if (!data.length) {
    orderCount.textContent = "";
    const empty = document.createElement("p");
    empty.className = "admin-empty";
    empty.textContent = "Aucune commande pour ce filtre.";
    orderList.append(empty);
    return;
  }

  orderCount.textContent = `${data.length} ${data.length === 1 ? "commande affichée" : "commandes affichées"}`;
  data.forEach(order => {
    ordersById.set(order.id, order);
    const card = document.createElement("article");
    card.className = "admin-order-card";
    const heading = document.createElement("div");
    heading.className = "admin-order-heading";
    const orderIdentity = document.createElement("div");
    orderIdentity.className = "admin-order-identity";
    const title = document.createElement("h3");
    title.textContent = `Commande #${order.id.slice(0, 8).toUpperCase()}`;
    const statusBadge = document.createElement("span");
    statusBadge.className = `admin-order-status-badge is-${order.status}`;
    statusBadge.textContent = productStatuses[order.status] || "Statut inconnu";
    orderIdentity.append(title, statusBadge);
    const date = document.createElement("time");
    date.dateTime = order.created_at;
    date.textContent = new Intl.DateTimeFormat("fr-MA", { dateStyle: "medium", timeStyle: "short" }).format(new Date(order.created_at));
    const headingActions = document.createElement("div");
    headingActions.className = "admin-order-head-actions";
    const printButton = document.createElement("button");
    printButton.className = "button admin-print-order";
    printButton.type = "button";
    printButton.dataset.id = order.id;
    printButton.textContent = "Imprimer le ticket";
    headingActions.append(date, printButton);
    heading.append(orderIdentity, headingActions);

    const customer = document.createElement("dl");
    customer.className = "admin-order-customer";
    [
      ["Client", order.customer_name],
      ["Téléphone", order.phone],
      ["Adresse de livraison", order.delivery_address]
    ].forEach(([label, value]) => {
      const detail = document.createElement("div");
      detail.className = "admin-order-customer-detail";
      const term = document.createElement("dt");
      term.textContent = label;
      const description = document.createElement("dd");
      description.textContent = value || "Non renseigné";
      detail.append(term, description);
      customer.append(detail);
    });

    const lines = document.createElement("ul");
    lines.className = "admin-order-lines";
    (order.order_items || []).forEach(item => {
      const line = document.createElement("li");
      line.className = "admin-order-line";
      const name = document.createElement("span");
      name.className = "admin-order-item-name";
      name.textContent = item.product_name;
      const details = document.createElement("span");
      details.className = "admin-order-item-details";
      details.textContent = `${item.quantity} × ${formatAdminPrice(item.unit_price)}`;
      const subtotal = document.createElement("strong");
      subtotal.className = "admin-order-item-subtotal";
      subtotal.textContent = formatAdminPrice(item.quantity * item.unit_price);
      line.append(name, details, subtotal);
      lines.append(line);
    });

    const footer = document.createElement("div");
    footer.className = "admin-order-footer";
    const totalLabel = document.createElement("span");
    totalLabel.className = "admin-order-total-label";
    totalLabel.textContent = "Total de la commande";
    const total = document.createElement("strong");
    total.className = "admin-order-total";
    total.textContent = formatAdminPrice(order.total);
    const statusControl = document.createElement("div");
    statusControl.className = "admin-order-status-control";
    const status = document.createElement("select");
    status.className = "admin-order-status";
    status.dataset.id = order.id;
    status.setAttribute("aria-label", `Modifier le statut de la commande ${order.id.slice(0, 8).toUpperCase()}`);
    Object.entries(productStatuses).forEach(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      option.selected = value === order.status;
      status.append(option);
    });
    const saveStatus = document.createElement("button");
    saveStatus.className = "button button-purple admin-save-status";
    saveStatus.type = "button";
    saveStatus.dataset.id = order.id;
    saveStatus.textContent = "Mettre à jour";
    statusControl.append(status, saveStatus);
    footer.append(totalLabel, total, statusControl);
    card.append(heading, customer, lines, footer);
    orderList.append(card);
  });
}

function formatAdminPrice(value) {
  return `${new Intl.NumberFormat("fr-MA", { maximumFractionDigits: 2 }).format(Number(value))} DH`;
}

function buildPrintTicket(order) {
  const ticket = document.createElement("article");
  ticket.className = "admin-print-ticket-content";

  const brand = document.createElement("p");
  brand.className = "admin-print-brand";
  brand.textContent = "TALOURDTE";
  const heading = document.createElement("h1");
  heading.textContent = "TICKET DE COMMANDE";
  const reference = document.createElement("p");
  reference.className = "admin-print-reference";
  reference.textContent = `N° ${order.id.slice(0, 8).toUpperCase()}`;
  const date = document.createElement("p");
  date.className = "admin-print-date";
  date.textContent = new Intl.DateTimeFormat("fr-MA", { dateStyle: "medium", timeStyle: "short" }).format(new Date(order.created_at));
  const status = document.createElement("p");
  status.className = "admin-print-status";
  status.textContent = `Statut : ${productStatuses[order.status] || "Inconnu"}`;
  ticket.append(brand, heading, reference, date, status);

  const customerDetails = document.createElement("dl");
  customerDetails.className = "admin-print-customer";
  [
    ["Client", order.customer_name],
    ["Téléphone", order.phone],
    ["Adresse", order.delivery_address]
  ].forEach(([label, value]) => {
    const term = document.createElement("dt");
    term.textContent = label;
    const description = document.createElement("dd");
    description.textContent = value || "Non renseigné";
    customerDetails.append(term, description);
  });
  ticket.append(customerDetails);

  const items = document.createElement("ul");
  items.className = "admin-print-items";
  (order.order_items || []).forEach(item => {
    const row = document.createElement("li");
    const product = document.createElement("span");
    product.textContent = item.product_name;
    const quantity = document.createElement("span");
    quantity.textContent = `${item.quantity} × ${formatAdminPrice(item.unit_price)}`;
    const subtotal = document.createElement("strong");
    subtotal.textContent = formatAdminPrice(item.quantity * item.unit_price);
    row.append(product, quantity, subtotal);
    items.append(row);
  });
  ticket.append(items);

  const total = document.createElement("p");
  total.className = "admin-print-total";
  const totalLabel = document.createElement("span");
  totalLabel.textContent = "TOTAL";
  const totalAmount = document.createElement("strong");
  totalAmount.textContent = formatAdminPrice(order.total);
  total.append(totalLabel, totalAmount);
  const thanks = document.createElement("p");
  thanks.className = "admin-print-thanks";
  thanks.textContent = "Merci pour votre commande";
  ticket.append(total, thanks);
  return ticket;
}

window.addEventListener("afterprint", () => printTicket.replaceChildren());

async function checkAdmin(session) {
  if (!session) {
    setAuthenticated(false);
    return;
  }
  const { data, error } = await adminClient
    .from("admin_users")
    .select("user_id")
    .eq("user_id", session.user.id)
    .maybeSingle();
  if (error) {
    console.error("Erreur de vérification des droits administrateur :", error);
    showAdminMessage(`Impossible de vérifier les droits : ${error.message}`, true);
    await adminClient.auth.signOut();
    setAuthenticated(false);
    return;
  }
  if (!data) {
    await adminClient.auth.signOut();
    setAuthenticated(false);
    showAdminMessage("Ce compte n’a pas les droits administrateur.", true);
    return;
  }

  currentAdminEmailValue = session.user.email || "";
  currentAdminEmail.textContent = currentAdminEmailValue || "Non disponible";
  setAuthenticated(true);
  showAdminMessage("");
  await Promise.all([loadProducts(), loadOrders()]);
}

loginForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!loginForm.reportValidity()) return;
  if (!adminClient) {
    showAdminMessage(window.TALOURDTE_SUPABASE_ERROR || "Supabase n’est pas configuré.", true);
    return;
  }
  const values = new FormData(loginForm);
  const { data, error } = await adminClient.auth.signInWithPassword({
    email: values.get("email"),
    password: values.get("password")
  });
  if (error) {
    console.error("Échec de connexion administrateur :", error);
    showAdminMessage(`Connexion impossible : ${error.message}`, true);
    return;
  }
  await checkAdmin(data.session);
});

document.querySelector(".admin-signout").addEventListener("click", async () => {
  const { error } = await adminClient.auth.signOut();
  if (error) {
    console.error("Erreur de déconnexion :", error);
    showAdminMessage(`Déconnexion impossible : ${error.message}`, true);
    return;
  }
  setAuthenticated(false);
});

document.querySelectorAll(".admin-tab").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".admin-tab").forEach(tab => {
      const selected = tab === button;
      tab.classList.toggle("active", selected);
      tab.setAttribute("aria-pressed", String(selected));
    });
    document.querySelectorAll(".admin-section").forEach(section => {
      section.hidden = section.dataset.panel !== button.dataset.tab;
    });
    if (button.dataset.tab === "orders") loadOrders();
    if (button.dataset.tab === "settings") loadStoreSettings();
  });
});

document.querySelector("#new-product-button").addEventListener("click", () => {
  productForm.reset();
  productImageFileInput.value = "";
  selectedProductImageFiles = [];
  existingProductImageUrls = [];
  productForm.elements.image_url.value = "";
  productForm.elements.id.value = "";
  productForm.elements.active.checked = true;
  document.querySelector(".product-form-title").textContent = "Ajouter un produit";
  document.querySelector(".admin-product-form-description").textContent = "Renseignez les informations qui seront visibles dans votre boutique.";
  document.querySelector(".admin-save-product").textContent = "Ajouter le produit";
  updateProductImagePreview();
  productForm.hidden = false;
  productForm.scrollIntoView({ behavior: "smooth", block: "start" });
});

productForm.elements.name.addEventListener("input", () => {
  if (!productForm.elements.id.value || !productForm.elements.slug.value) {
    productForm.elements.slug.value = slugify(productForm.elements.name.value);
  }
});

productForm.elements.slug.addEventListener("input", () => {
  productForm.elements.slug.value = slugify(productForm.elements.slug.value);
});

function closeProductForm() {
  productForm.reset();
  productImageFileInput.value = "";
  selectedProductImageFiles = [];
  existingProductImageUrls = [];
  productForm.elements.image_url.value = "";
  productForm.hidden = true;
  updateProductImagePreview();
}

document.querySelector(".admin-cancel-edit").addEventListener("click", closeProductForm);
document.querySelector(".admin-close-form").addEventListener("click", closeProductForm);

productForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!productForm.reportValidity()) return;
  const values = new FormData(productForm);
  const imageFiles = [...selectedProductImageFiles];
  let imageUrls = imageFiles.length ? [] : [...existingProductImageUrls];
  if (imageFiles.length) {
    if (imageFiles.length > maxProductImages || imageFiles.some(imageFile =>
      !productImageTypes.has(imageFile.type) || imageFile.size > maxProductImageSize
    )) {
      showAdminMessage("Choisissez jusqu’à 4 images valides de 5 Mo maximum chacune.", true);
      return;
    }

    for (const imageFile of imageFiles) {
      const extension = productImageTypes.get(imageFile.type);
      const fileId = typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const objectPath = `products/${fileId}.${extension}`;
      const { data: uploadedImage, error: uploadError } = await adminClient
        .storage
        .from("product-images")
        .upload(objectPath, imageFile, {
          cacheControl: "3600",
          contentType: imageFile.type,
          upsert: false
        });
      if (uploadError) {
        console.error("Erreur d’import de l’image du produit :", uploadError);
        showAdminMessage(`L’image ${imageFile.name} n’a pas été importée : ${uploadError.message}`, true);
        return;
      }
      imageUrls.push(adminClient.storage.from("product-images").getPublicUrl(uploadedImage.path).data.publicUrl);
    }

    existingProductImageUrls = imageUrls;
    selectedProductImageFiles = [];
    productForm.elements.image_url.value = imageUrls[0];
    productImageFileInput.value = "";
    updateProductImagePreview();
  }

  if (!imageUrls.length || imageUrls.some(imageUrl => !imageUrl.startsWith("https://"))) {
    showAdminMessage("Ajoutez au moins une image depuis votre appareil.", true);
    return;
  }
  const imageUrl = imageUrls[0];
  const product = {
    slug: String(values.get("slug")).trim(),
    name: String(values.get("name")).trim(),
    category: values.get("category"),
    price: Number(values.get("price")),
    image_url: imageUrl,
    image_urls: imageUrls,
    description: String(values.get("description")).trim(),
    active: productForm.elements.active.checked
  };
  const id = String(values.get("id") || "");
  const request = id
    ? adminClient.from("products").update(product).eq("id", id)
    : adminClient.from("products").insert(product);
  const { error } = await request;
  if (error) {
    console.error("Erreur d’enregistrement du produit :", error);
    showAdminMessage(`Le produit n’a pas été enregistré : ${error.message}`, true);
    return;
  }
  closeProductForm();
  showAdminMessage("Produit enregistré.");
  await loadProducts();
});

settingsForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!settingsForm.reportValidity()) return;

  const values = new FormData(settingsForm);
  const settings = { id: 1 };
  for (const name of ["whatsapp_url", "instagram_url", "facebook_url", "tiktok_url"]) {
    const value = String(values.get(name) || "").trim();
    if (!value) {
      if (name === "whatsapp_url") {
        showAdminMessage("Le lien WhatsApp est obligatoire.", true);
        return;
      }
      settings[name] = null;
      continue;
    }

    let url;
    try {
      url = new URL(value);
    } catch {
      showAdminMessage("Vérifiez le format des liens sociaux.", true);
      return;
    }
    if (url.protocol !== "https:") {
      showAdminMessage("Les liens sociaux doivent commencer par HTTPS.", true);
      return;
    }
    settings[name] = url.href;
  }

  const { error } = await adminClient.from("store_settings").upsert(settings, { onConflict: "id" });
  if (error) {
    console.error("Erreur d’enregistrement des liens sociaux :", error);
    showAdminMessage(`Les liens sociaux n’ont pas été enregistrés : ${error.message}`, true);
    return;
  }
  showAdminMessage("Liens sociaux enregistrés.");
});

credentialsForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!credentialsForm.reportValidity()) return;

  const values = new FormData(credentialsForm);
  const email = String(values.get("new_email") || "").trim();
  const password = String(values.get("new_password") || "");
  const confirmPassword = String(values.get("confirm_password") || "");

  if (!email && !password) {
    showAdminMessage("Saisissez une nouvelle adresse email ou un nouveau mot de passe.", true);
    return;
  }
  if (email && email.toLowerCase() === currentAdminEmailValue.toLowerCase()) {
    showAdminMessage("Cette adresse email est déjà utilisée pour ce compte.", true);
    return;
  }
  if (password && password !== confirmPassword) {
    showAdminMessage("Les deux mots de passe ne correspondent pas.", true);
    return;
  }
  if (!password && confirmPassword) {
    showAdminMessage("Saisissez le nouveau mot de passe avant de le confirmer.", true);
    return;
  }

  const updates = {};
  if (email) updates.email = email;
  if (password) updates.password = password;

  const submitButton = credentialsForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  try {
    const { data, error } = await adminClient.auth.updateUser(updates);
    if (error) {
      console.error("Erreur de mise à jour des identifiants administrateur :", error);
      showAdminMessage(`Les identifiants n’ont pas été mis à jour : ${error.message}`, true);
      return;
    }

    if (data.user?.email) {
      currentAdminEmailValue = data.user.email;
      currentAdminEmail.textContent = currentAdminEmailValue;
    }
    credentialsForm.reset();
    if (email && password) {
      showAdminMessage("Mot de passe mis à jour. Confirmez la nouvelle adresse email si un message vous est envoyé.");
    } else if (email) {
      showAdminMessage("Demande de changement d’email envoyée. Confirmez la nouvelle adresse si Supabase le demande.");
    } else {
      showAdminMessage("Mot de passe administrateur mis à jour.");
    }
  } finally {
    submitButton.disabled = false;
  }
});

productList.addEventListener("click", async event => {
  const editButton = event.target.closest(".admin-edit-product");
  if (editButton) {
    const { data, error } = await adminClient.from("products").select("*").eq("id", editButton.dataset.id).single();
    if (error) {
      console.error("Erreur de chargement du produit :", error);
      showAdminMessage(`Impossible de charger le produit : ${error.message}`, true);
      return;
    }
    editProduct(data);
    return;
  }

  const toggleButton = event.target.closest(".admin-toggle-product");
  if (!toggleButton) return;
  const { error } = await adminClient
    .from("products")
    .update({ active: toggleButton.dataset.active !== "true" })
    .eq("id", toggleButton.dataset.id);
  if (error) {
    console.error("Erreur de publication du produit :", error);
    showAdminMessage(`Impossible de modifier la visibilité : ${error.message}`, true);
    return;
  }
  showAdminMessage("Visibilité du produit mise à jour.");
  await loadProducts();
});

orderList.addEventListener("click", async event => {
  const printButton = event.target.closest(".admin-print-order");
  if (printButton) {
    const order = ordersById.get(printButton.dataset.id);
    if (!order) {
      showAdminMessage("Cette commande n’est plus disponible. Actualisez la liste.", true);
      return;
    }
    printTicket.replaceChildren(buildPrintTicket(order));
    window.print();
    return;
  }

  const button = event.target.closest(".admin-save-status");
  if (!button) return;
  const select = orderList.querySelector(`.admin-order-status[data-id="${CSS.escape(button.dataset.id)}"]`);
  const { error } = await adminClient
    .from("orders")
    .update({ status: select.value })
    .eq("id", button.dataset.id);
  if (error) {
    console.error("Erreur de mise à jour de la commande :", error);
    showAdminMessage(`Le statut n’a pas été modifié : ${error.message}`, true);
    return;
  }
  showAdminMessage("Statut de la commande mis à jour.");
  await loadOrders();
});

orderFilter.addEventListener("change", loadOrders);
document.querySelector(".admin-refresh-orders").addEventListener("click", loadOrders);

async function initializeAdmin() {
  let client;
  try {
    client = await window.talourdteSupabaseReady;
  } catch (error) {
    console.error("Erreur de connexion à Supabase :", error);
    showAdminMessage(window.TALOURDTE_SUPABASE_ERROR || "Impossible de se connecter à Supabase.", true);
    loginForm.querySelector("button").disabled = true;
    return;
  }
  if (!client) {
    showAdminMessage(window.TALOURDTE_SUPABASE_ERROR || "Supabase n’est pas configuré.", true);
    loginForm.querySelector("button").disabled = true;
    return;
  }
  adminClient = client;
  const { data, error } = await adminClient.auth.getSession();
  if (error) {
    console.error("Erreur de lecture de la session :", error);
    showAdminMessage(`Impossible de lire la session : ${error.message}`, true);
    return;
  }
  await checkAdmin(data.session);
}

initializeAdmin().catch(error => {
  console.error("Erreur inattendue dans l’administration :", error);
  showAdminMessage("Une erreur inattendue a empêché le chargement de l’administration.", true);
});
