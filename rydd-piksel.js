// Cleans up after the TikTok pixel, which was removed from this site in December 2026.
// REMOVE AFTER 2027-03-31: delete this file, its script tags and test/rydding.test.mjs.
//
// Visitors who answered the old cookie banner still have the answer in their browser, and those
// who said yes also have the cookies the pixel set on our own domain. This deletes both.
// It sends nothing, stores nothing new and loads nothing.
//
// ofh-consent          our own stored answer to the banner (localStorage)
// _ttp                 TikTok's visitor id
// ttclid               TikTok's ad click id
// ttcsid, ttcsid_<id>  TikTok's session id, one general and one per pixel
//   (these are in TikTok's own help article "About using cookies with TikTok Pixel")
// _tt_enable_cookie    the pixel's test of whether cookies work; not in TikTok's list
//
// Cookies on TikTok's own domain belong to TikTok, and no script of ours can reach them.
(() => {
  try { localStorage.removeItem("ofh-consent"); } catch { /* storage is blocked */ }
  try {
    const names = document.cookie.split(";").map(part => part.split("=")[0].trim())
      .filter(name => /^(?:_ttp|_tt_enable_cookie|ttclid|ttcsid(?:_.*)?)$/.test(name));
    // A cookie is only deleted when the domain matches the one it was set with, so try the host
    // itself and every parent domain. Browsers ignore the ones that do not apply.
    const labels = location.hostname.split(".");
    const domains = [""];
    for (let i = 0; i < labels.length - 1; i++) domains.push("; domain=" + labels.slice(i).join("."));
    for (const name of names)
      for (const domain of domains) document.cookie = name + "=; max-age=0; path=/" + domain;
  } catch { /* cookies are blocked */ }
})();
