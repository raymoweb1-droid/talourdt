document.querySelector(".contact-form").addEventListener("submit", event => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;

  const values = new FormData(form);
  const message = [
    `Bonjour, je vous contacte depuis le site Talourdte.`,
    `Nom : ${values.get("name")}`,
    `Email : ${values.get("email")}`,
    `Objet : ${values.get("subject")}`,
    `Message : ${values.get("message")}`
  ].join("\n");
  document.querySelector(".form-message").textContent = "WhatsApp va s’ouvrir. Vérifiez le message puis envoyez-le.";
  window.location.href = `https://wa.me/212702403971?text=${encodeURIComponent(message)}`;
});
