/* "Tell me when it's out" email form.
 *   <div data-launch-list="sortside" data-name="Sortside"></div>   one game
 *   <div data-launch-list="new-games"></div>                       any new game
 * Saves through public.join_launch_list (Supabase); only the CEO account can read the list
 * (portal > Settings > Launch list). SQL: guidnic-portal-backend/supabase_20261219_launch_list.sql
 */
(function () {
  var URL_BASE = "https://arwdpdhpfwivsfqbgfib.supabase.co";
  var KEY = "sb_publishable_oxt-ni09Zrntky503aojkA_WawbPJMu";

  function mount(box, n) {
    var slug = box.getAttribute("data-launch-list");
    var name = box.getAttribute("data-name");
    var id = "launchEmail" + n;
    var form = document.createElement("form");
    form.className = "launch-form";
    form.noValidate = true;
    form.innerHTML =
      '<label for="' + id + '"></label>' +
      '<div class="launch-row"><input id="' + id + '" type="email" name="email" autocomplete="email" inputmode="email" maxlength="254" placeholder="you@example.com" required>' +
      '<button type="submit">Tell me</button></div>' +
      (name ? '<label class="launch-more"><input type="checkbox" name="more"> Also tell me about other new games</label>' : "") +
      '<div class="launch-hp" aria-hidden="true"><label>Leave this empty<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>' +
      '<p class="launch-note">One email per launch, nothing else. Ages 13 and up. <a href="/website-privacy.html#launch-list">How we use your email</a></p>' +
      '<p class="launch-msg" role="status"></p>';
    form.querySelector("label").textContent = name ? "Get an email when " + name + " comes out" : "Get an email when a new game comes out";
    box.appendChild(form);

    var input = form.elements.email, btn = form.querySelector("button"), msg = form.querySelector(".launch-msg");
    function say(text, bad) {
      msg.textContent = text;
      msg.classList.toggle("bad", !!bad);
      if (bad) input.setAttribute("aria-invalid", "true"); else input.removeAttribute("aria-invalid");
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = input.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { say("Enter a full email address, like you@example.com.", true); input.focus(); return; }
      var games = [slug];
      if (form.elements.more && form.elements.more.checked) games.push("new-games");
      btn.disabled = true;
      say("Saving…");
      fetch(URL_BASE + "/rest/v1/rpc/join_launch_list", {
        method: "POST", credentials: "omit",
        headers: { "Content-Type": "application/json", apikey: KEY, Authorization: "Bearer " + KEY },
        body: JSON.stringify({ p_email: email, p_games: games, p_path: location.pathname, p_website: form.elements.website.value })
      }).then(function (res) {
        if (res.ok) {
          form.innerHTML = '<p class="launch-done" role="status" tabindex="-1">You\'re on the list. We\'ll email you when ' + "</p>";
          var done = form.firstChild;
          done.textContent = "You're on the list. We'll email you when " + (name ? name + " comes out." : "a new game comes out.");
          done.focus();
          return;
        }
        return res.json().catch(function () { return {}; }).then(function (err) {
          btn.disabled = false;
          say(err.message === "invalid_email" ? "That email address doesn't look right. Please check it."
            : "We couldn't save that just now. Please try again in a minute.", true);
        });
      }).catch(function () {
        btn.disabled = false;
        say("We couldn't reach the server. Check your connection and try again.", true);
      });
    });
  }
  var boxes = document.querySelectorAll("[data-launch-list]");
  for (var i = 0; i < boxes.length; i++) mount(boxes[i], i);
})();
