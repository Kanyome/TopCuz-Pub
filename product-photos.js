/* Shared product photo resolver for GitHub-hosted catalogue assets and Supabase Storage. */
(function (global) {
  "use strict";
  function topcuzProductPhoto(item, client) {
    if (!item || !item.image_path) return null;
    const path = String(item.image_path);
    if (path.startsWith("repo:")) {
      return "./" + path.slice(5).split("/").map(encodeURIComponent).join("/");
    }
    if (/^https:\/\//i.test(path)) return path;
    if (client && client.storage) {
      return client.storage.from("menu-photos").getPublicUrl(path).data.publicUrl;
    }
    return null;
  }
  global.topcuzProductPhoto = topcuzProductPhoto;
})(window);
