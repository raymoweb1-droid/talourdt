(function () {
  const storageKey = "talourdte-cart";

  function read() {
    const stored = localStorage.getItem(storageKey);
    if (!stored) return [];
    const items = JSON.parse(stored);
    if (!Array.isArray(items) || items.some(item =>
      !item || typeof item.id !== "string" || typeof item.name !== "string" ||
      typeof item.image !== "string" || !Number.isFinite(item.price) ||
      !Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 100
    )) throw new TypeError("Le panier enregistré est invalide.");
    return items;
  }

  function total(items) {
    return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  }

  function updateHeader(items) {
    const amount = total(items || read());
    document.querySelectorAll(".cart-total").forEach(element => {
      element.textContent = `${amount} DH`;
    });
  }

  function save(items) {
    localStorage.setItem(storageKey, JSON.stringify(items));
    updateHeader(items);
  }

  function add(product, quantity) {
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100) {
      throw new RangeError("La quantité doit être comprise entre 1 et 100.");
    }
    const items = read();
    const existing = items.find(item => item.id === product.id);
    if (existing && existing.quantity + quantity > 100) {
      throw new RangeError("La quantité maximale par produit est de 100.");
    }
    if (existing) existing.quantity += quantity;
    else items.push({
      id: product.id,
      name: product.name,
      image: product.image,
      price: product.price,
      quantity
    });
    save(items);
  }

  window.TalourdteCart = { read, save, add, total, updateHeader };
  window.addEventListener("storage", () => updateHeader());
  updateHeader();
})();
