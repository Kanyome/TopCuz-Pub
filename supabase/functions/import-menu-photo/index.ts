import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

function validateImageUrl(raw: string): URL {
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error("Enter a valid direct image URL."); }
  if (url.protocol !== "https:") throw new Error("Use a secure HTTPS image URL.");
  if (url.username || url.password) throw new Error("Image URLs must not contain login credentials.");
  const host = url.hostname.toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".localhost") ||
      host.endsWith(".local") || host.endsWith(".internal") ||
      /^\d+(\.\d+){3}$/.test(host) || host.includes(":")) {
    throw new Error("This image host is not allowed.");
  }
  return url;
}

async function fetchImage(rawUrl: string) {
  let url = validateImageUrl(rawUrl);
  let response: Response | null = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    response = await fetch(url, { redirect: "manual", headers: { "Accept": "image/jpeg,image/png,image/webp" } });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      if (!location || attempt === 3) throw new Error("The image website redirected too many times.");
      url = validateImageUrl(new URL(location, url).toString());
      continue;
    }
    break;
  }
  if (!response || !response.ok) throw new Error("The website did not return an accessible image.");
  const type = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  const extensions: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };
  const ext = extensions[type];
  if (!ext) throw new Error("Only JPEG, PNG and WebP image files can be imported.");
  const length = Number(response.headers.get("content-length") || 0);
  if (length > 5 * 1024 * 1024) throw new Error("Image is larger than the 5 MB limit.");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("The website returned an unreadable image.");
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > 5 * 1024 * 1024) {
      await reader.cancel();
      throw new Error("Image is larger than the 5 MB limit.");
    }
    chunks.push(value);
  }
  if (!total) throw new Error("The website returned an empty image.");
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  const isJpeg = type === "image/jpeg" && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng = type === "image/png" && bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const isWebp = type === "image/webp" && bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  if (!(isJpeg || isPng || isWebp)) throw new Error("The downloaded file does not match its image format.");
  return { bytes, type, ext };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return json({ error: "Sign in as a manager or owner." }, 401);

  try {
    const { item_id, image_url } = await req.json();
    const itemId = Number(item_id);
    if (!Number.isSafeInteger(itemId) || itemId <= 0) throw new Error("Select a valid menu item.");
    if (typeof image_url !== "string" || image_url.length > 2048) throw new Error("Enter a valid image URL.");

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } },
    );
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) return json({ error: "Your session is invalid. Sign in again." }, 401);

    const { bytes, type, ext } = await fetchImage(image_url);
    const path = `items/${itemId}/website-${crypto.randomUUID()}.${ext}`;
    const { error: uploadError } = await supabase.storage.from("menu-photos").upload(path, bytes, {
      contentType: type, upsert: false, cacheControl: "3600",
    });
    if (uploadError) throw new Error(uploadError.message);

    const { data, error: saveError } = await supabase.rpc("save_menu_item_photo", {
      p_item_id: itemId, p_path: path,
    });
    if (saveError) {
      await supabase.storage.from("menu-photos").remove([path]);
      throw new Error(saveError.message);
    }
    return json({ success: true, saved: data });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Image import failed." }, 400);
  }
});
