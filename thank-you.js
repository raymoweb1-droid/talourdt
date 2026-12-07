const orderReference = new URLSearchParams(window.location.search).get("order");
const orderIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

if (orderReference && orderIdPattern.test(orderReference)) {
  document.querySelector("#thank-you-order-id").textContent = orderReference.slice(0, 8).toUpperCase();
  document.querySelector("[data-order-reference]").hidden = false;
}
