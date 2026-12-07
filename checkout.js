const checkoutItems = document.querySelector(".checkout-items");
const checkoutTotal = document.querySelector(".checkout-total strong");
const checkoutForm = document.querySelector(".checkout-form");
const checkoutMessage = document.querySelector(".checkout-form .form-message");
const checkoutSubmit = document.querySelector(".checkout-submit");

function renderCheckout() {
  const items = window.TalourdteCart.read();
  checkoutItems.replaceChildren();
  items.forEach(item => {
    const row = document.createElement("article");
    row.className = "checkout-item";
    const image = document.createElement("img");
    image.src = item.image;
    image.alt = "";
    const details = document.createElement("div");
    const name = document.createElement("h3");
    name.textContent = item.name;
    const quantity = document.createElement("p");
    quantity.textContent = `${item.quantity} × ${item.price} DH`;
    details.append(name, quantity);
    const lineTotal = document.createElement("strong");
    lineTotal.textContent = `${item.quantity * item.price} DH`;
    row.append(image, details, lineTotal);
    checkoutItems.append(row);
  });
  checkoutTotal.textContent = `${window.TalourdteCart.total(items)} DH`;
  document.querySelector(".checkout-empty").hidden = items.length > 0;
  const config = window.TALOURDTE_SUPABASE_CONFIG;
  checkoutSubmit.disabled = items.length === 0 || !config || !config.url || !config.anonKey;
  if (checkoutSubmit.disabled && items.length > 0) {
    checkoutMessage.textContent = window.TALOURDTE_SUPABASE_ERROR || "Configurez Supabase avant de recevoir les commandes.";
  }
}

checkoutForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!checkoutForm.reportValidity()) return;
  let client;
  try {
    client = await window.talourdteSupabaseReady;
  } catch (error) {
    console.error("Erreur de connexion à Supabase :", error);
    checkoutMessage.textContent = window.TALOURDTE_SUPABASE_ERROR || "Impossible de se connecter à Supabase.";
    checkoutSubmit.disabled = false;
    return;
  }
  if (!client) {
    checkoutMessage.textContent = window.TALOURDTE_SUPABASE_ERROR || "Supabase n’est pas configuré.";
    return;
  }

  const items = window.TalourdteCart.read();
  if (!items.length) return;

  const values = new FormData(checkoutForm);
  checkoutSubmit.disabled = true;
  checkoutMessage.textContent = "Enregistrement de votre commande…";
  let result;
  try {
    result = await client.rpc("create_order", {
      p_customer_name: values.get("name"),
      p_phone: values.get("phone"),
      p_delivery_address: values.get("address"),
      p_items: items.map(item => ({ product_id: item.id, quantity: item.quantity }))
    });
  } catch (error) {
    console.error("Erreur inattendue pendant l’enregistrement de la commande :", error);
    checkoutMessage.textContent = "Une erreur de connexion a empêché l’enregistrement. Réessayez.";
    checkoutSubmit.disabled = false;
    return;
  }
  const { data: orderId, error } = result;

  if (error) {
    console.error("Erreur d’enregistrement de la commande :", error);
    checkoutMessage.textContent = `La commande n’a pas été enregistrée : ${error.message}`;
    checkoutSubmit.disabled = false;
    return;
  }

  window.TalourdteCart.save([]);
  window.location.assign(`thank-you.html?order=${encodeURIComponent(orderId)}`);
});

window.addEventListener("storage", renderCheckout);
renderCheckout();
