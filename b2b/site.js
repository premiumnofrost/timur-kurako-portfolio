"use strict";
(() => {
  const button = document.querySelector(".copy-email");
  const message = document.querySelector(".copy-message");
  if (button && message) {
    button.addEventListener("click", async () => {
      const value = button.dataset.copy;
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(value);
        } else {
          const field = document.createElement("textarea");
          field.value = value;
          field.setAttribute("readonly", "");
          field.style.position = "fixed";
          field.style.left = "-1000px";
          document.body.appendChild(field);
          field.select();
          const success = document.execCommand("copy");
          field.remove();
          if (!success) throw new Error("Copy denied");
        }
        message.textContent = "Скопировано";
      } catch {
        const address = document.querySelector(".contact-panel .email");
        if (address) {
          const range = document.createRange();
          range.selectNodeContents(address);
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
          address.scrollIntoView({ block: "nearest" });
          message.textContent = "Адрес выделен. Нажмите Ctrl+C";
        } else {
          message.textContent = "Скопируйте адрес вручную";
        }
      }
    });
  }
  const viewer = document.querySelector("#image-viewer");
  if (!viewer) return;
  for (const control of document.querySelectorAll("[data-image]")) {
    control.addEventListener("click", () => {
      const path = control.getAttribute("data-image");
      if (!path || !path.startsWith("media/")) return;
      viewer.querySelector("img").src = path;
      if (typeof viewer.showModal === "function") viewer.showModal();
      else viewer.setAttribute("open", "");
    });
  }
  viewer.addEventListener("click", (event) => {
    if (event.target === viewer) viewer.close();
  });
})();