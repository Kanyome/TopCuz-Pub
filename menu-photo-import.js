/* Manager-only product image import and persistence. */
(() => {
  "use strict";
  const $id = (id) => document.getElementById(id);
  const say = (message) => {
    const box = $id("message");
    if (box) { box.hidden = false; box.textContent = message; }
  };

  async function saveUploadedFile(itemId, file, input) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      say("Choose a JPG, PNG or WebP image up to 5 MB.");
      return;
    }
    const item = (window.dashboardMenu || []).find((x) => Number(x.id) === itemId);
    const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[file.type];
    const path = `items/${itemId}/${crypto.randomUUID()}.${ext}`;
    input.disabled = true;
    try {
      const { error: uploadError } = await topcuzClient.storage.from("menu-photos").upload(path, file, {
        upsert: false, contentType: file.type,
      });
      if (uploadError) throw uploadError;
      const { data, error } = await topcuzClient.rpc("save_menu_item_photo", {
        p_item_id: itemId, p_path: path,
      });
      if (error || !data?.image_path) {
        await topcuzClient.storage.from("menu-photos").remove([path]);
        throw error || new Error("The database did not confirm that the photo path was saved.");
      }
      say(`Photo uploaded and saved for menu item #${itemId}. It will be used in POS and Inventory.`);
      await window.refreshAll?.();
    } catch (error) {
      say("Photo upload failed: " + (error?.message || "Unknown error"));
    } finally {
      input.disabled = false;
    }
  }

  async function importWebsiteImage(itemId, input, button) {
    const url = input.value.trim();
    if (!url) { say("Paste a direct HTTPS image URL first."); return; }
    button.disabled = true;
    button.textContent = "Importing…";
    try {
      const { data, error } = await topcuzClient.functions.invoke("import-menu-photo", {
        body: { item_id: itemId, image_url: url },
      });
      if (error) throw error;
      if (!data?.success || !data?.saved?.image_path) throw new Error(data?.error || "The server did not confirm the saved image.");
      say(`Website image imported and saved for menu item #${itemId}. A copy is now in TopCuz storage.`);
      await window.refreshAll?.();
    } catch (error) {
      say("Website image import failed: " + (error?.message || "Check the image URL and try again."));
    } finally {
      button.disabled = false;
      button.textContent = "Import & save";
    }
  }

  function enhanceRows() {
    document.querySelectorAll("#inventoryRows input[data-photo-upload]").forEach((fileInput) => {
      const itemId = Number(fileInput.dataset.photoUpload);
      const parent = fileInput.parentElement;
      if (!parent || parent.querySelector("[data-website-photo-import]")) return;
      const wrap = document.createElement("div");
      wrap.dataset.websitePhotoImport = String(itemId);
      wrap.style.cssText = "display:flex;gap:5px;flex-wrap:wrap;margin-top:6px;max-width:290px";
      const urlInput = document.createElement("input");
      urlInput.type = "url";
      urlInput.placeholder = "Paste direct HTTPS image URL";
      urlInput.setAttribute("aria-label", "Website image URL for item " + itemId);
      urlInput.style.cssText = "width:190px;min-width:0;font-size:11px;padding:6px";
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "Import & save";
      button.style.cssText = "font-size:11px;padding:6px";
      button.addEventListener("click", () => importWebsiteImage(itemId, urlInput, button));
      wrap.append(urlInput, button);
      parent.appendChild(wrap);
    });
  }

  // Capture the existing file-input change before the legacy handler can issue a
  // direct menu_items UPDATE (which is intentionally not permitted by RLS).
  document.addEventListener("change", (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !input.matches("input[data-photo-upload]")) return;
    event.stopImmediatePropagation();
    event.preventDefault();
    saveUploadedFile(Number(input.dataset.photoUpload), input.files?.[0], input);
  }, true);

  const target = document.getElementById("inventoryRows");
  if (target) {
    new MutationObserver(enhanceRows).observe(target, { childList: true, subtree: true });
    enhanceRows();
  }
})();
