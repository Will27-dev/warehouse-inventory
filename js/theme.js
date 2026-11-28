/* Apply dark mode before the page draws: the signed-in person's profile, or this device's setting. */
(function () {
  try {
    var s = JSON.parse(localStorage.getItem("wh-session") || "null"),
      d = s && JSON.parse(localStorage.getItem("wh-lookup-v2") || "null"),
      p = d && d.profiles && d.profiles[s.email];
    // Signed out: this device's own setting, from the switch on the first screen.
    if (s ? p && p.dark : localStorage.getItem("wh-dark") === "1") document.documentElement.classList.add("dark");
  } catch (e) {}
})();
