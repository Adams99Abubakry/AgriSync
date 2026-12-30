const $ = (q) => document.querySelector(q),
  dlg = $("dialog"),
  main = $("main"),
  cats = ["All produce", "Vegetables", "Fruits", "Grains", "Tubers"],
  roles = ["Buyer", "Farmer", "Driver", "Admin"];
let data,
  u,
  page = "market",
  cat = cats[0],
  query = "",
  loc = "",
  sort = "",
  max = "",
  saved = false,
  route = "",
  timer,
  current = "",
  pending = "",
  version = 0;
const e = (v) =>
    String(v ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;"),
  naira = (n) => "₦" + n.toLocaleString("en-NG"),
  ic = (n) => '<i style="--ic:url(/icons/' + n + '.svg)"></i>',
  user = (id) => data.users.find((x) => x.id === id),
  item = (id) => data.items.find((x) => x.id === id),
  job = (id) => data.jobs.find((x) => x.id === id);
const btn = (t, action, c = "", title = "") =>
    `<button type=button class="${c}" onclick="${action}" aria-label="${title || t.replace(/<[^>]*>/g, "")}">${t}</button>`,
  round = (n, a, t, c = "") => btn(ic(n), a, "round " + c, t),
  field = (k, l, v = "", type = "text", extra = "") =>
    `<label>${l}<input required name="${k}" type="${type}" value="${e(v)}" ${extra}></label>`,
  num = (k, l, v = "", min = 1) => field(k, l, v, "number", "min=" + min),
  opts = (arr, v) =>
    arr
      .map((x) => `<option ${x === v ? "selected" : ""}>${e(x)}</option>`)
      .join(""),
  sel = (k, l, arr, v) =>
    `<label>${l}<select name="${k}">${opts(arr, v)}</select></label>`,
  form = (a, body, t, id = "", target = "") =>
    `<form onsubmit="submitForm(event,'${a}','${id}','${target}')">${body}<button class=green>${t}</button></form>`,
  act = (a, id, t, c = "green") => btn(t, `send('${a}',{id:'${id}'})`, c);
function modal(title, html) {
  dlg.innerHTML =
    `<div class=bar><h2>${title}</h2>${round("x", "dlg.close()", "Close")}</div><div class=notice></div>` +
    html;
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}
function warn(t) {
  if (dlg.open) {
    $(".notice").textContent = t;
    dlg.scrollTop = 0;
  } else {
    let n = $("aside");
    n.hidden = false;
    n.textContent = t;
    clearTimeout(timer);
    timer = setTimeout(() => (n.hidden = true), 3200);
  }
}
async function fetchData(body) {
  let r = await fetch("/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    d = await r.json();
  if (d.error) throw Error(d.error);
  return d;
}
let busy = false;
async function send(action = "", b = {}) {
  if (busy) return;
  busy = true;
  version++;
  try {
    const response = await fetchData({ ...b, action });
    if (response.needsProfile) return profileSetup();
    if (action === "email")
      import("/email.js").then((m) => m.clear()).catch(() => {});
    data = response;
    u = data.me;
    if (["login", "demo", "email"].includes(action)) {
      page = u.role === "Buyer" ? "market" : "desk";
      saved = false;
    }
    if (action === "logout") {
      page = "market";
      saved = false;
      pending = "";
    }
    dlg.close();
    render();
    if (action === "save" && b.detail) detail(b.id);
    if (["order", "request"].includes(action)) {
      go("desk");
      trip(data.jobs[0].id);
    }
    if (
      [
        "chat",
        "review",
        "issue",
        "resolve",
        "accept",
        "confirm",
        "dispatch",
        "start",
        "deliver",
        "cancel",
      ].includes(action)
    )
      trip(b.id);
    if (
      ["login", "demo", "email"].includes(action) &&
      pending &&
      u.role === "Buyer"
    )
      detail(pending);
    pending = "";
  } catch (err) {
    warn(err.message);
  } finally {
    busy = false;
  }
}
async function submitForm(ev, a, id, target) {
  ev.preventDefault();
  let f = ev.target,
    b = Object.fromEntries(new FormData(f));
  b.id = id;
  b.target = target;
  if (a === "filters") {
    loc = b.location;
    max = b.max;
    dlg.close();
    render();
    return;
  }
  if (a === "list") {
    try {
      let im = await createImageBitmap(b.photo),
        c = document.createElement("canvas"),
        s = Math.min(1, 850 / im.width, 850 / im.height);
      c.width = im.width * s;
      c.height = im.height * s;
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      b.photo = c.toDataURL("image/jpeg", 0.77);
    } catch {
      return warn("Choose a valid photo");
    }
  }
  if (["register", "signin", "reset", "complete"].includes(a))
    return emailFlow(a, b, f);
  send(a, b);
}
function go(p) {
  dlg.close();
  page = p;
  render();
  scrollTo(0, 0);
}
function render() {
  const link = (t, p) => btn(t, `go('${p}')`, page === p ? "active" : "");
  $("header").innerHTML =
    btn(
      '<img src="/mark.svg" alt="">Agr<span>ı</span>Sync',
      "resetMarket()",
      "logo",
      "AgriSync",
    ) +
    `<nav>${link("Marketplace", "market")}${u ? link("Dashboard", "desk") + link("Wallet", "wallet") : btn("Transport", "transport()") + btn("How it works", "about()")}</nav><div class=row>${u ? round("heart", "favorites()", "Saved produce", saved ? "liked" : "") + btn(ic("bell") + (u.alerts.length || ""), "alerts()", "round", "Notifications") + btn(ic("user-round") + e(u.name.split(" ")[0].slice(0, 10)), "profile()", "outline") : btn("Log in", "auth()") + btn("Get started " + ic("arrow-up-right"), "auth(true)", "green")}</div>`;
  if (!u) page = "market";
  if (page === "market") market();
  else dashboard();
}
function resetMarket() {
  saved = false;
  query = loc = max = sort = "";
  cat = cats[0];
  go("market");
}
function favorites() {
  saved = !saved;
  query = loc = max = "";
  cat = cats[0];
  go("market");
  $("#results").scrollIntoView();
}
const locations = () => [
  "All locations",
  ...new Set(data.items.map((x) => x.location)),
];
function market() {
  main.innerHTML = `<div class=hero><div class=inner><h1>Fresh produce,<br><em>straight from farms.</em></h1><p>Buy directly from Nigerian farmers and get it delivered to your door.</p>
 <div class=search>${ic("search")}<input aria-label="Search produce" placeholder="Search for produce..." value="${e(query)}" oninput="query=this.value;cards()" onkeydown="if(event.key==='Enter')results()"><label class=line>${ic("map-pin")}<select aria-label="Location" onchange="loc=this.value;cards()">${opts(locations(), loc)}</select></label>${btn("Search", "results()", "green")}</div></div></div>
 <div class=wrap id=results><div class=bar><div class="row chips">${cats.map((x, i) => btn(ic(["layout-grid", "carrot", "apple", "wheat", "sprout"][i]) + x, `category(${i})`, "chip " + (cat === x ? "on" : ""))).join("")}</div>${btn(ic("sliders-horizontal") + "<span class=hide>Filters</span>" + (max || (loc && loc !== locations()[0]) ? " •" : ""), "filters()", "outline", "Filters")}</div>
 <div class="bar section"><h2>${saved ? "Saved produce" : "Fresh picks"}</h2><div class=row><small class=hide>Sort by</small><select aria-label="Sort by" class=sort onchange="sort=this.value;cards()">${opts(["Recommended", "Price: low to high", "Price: high to low", "Name"], sort)}</select></div></div><div class=grid></div></div>`;
  cards();
}
function results() {
  cards();
  $("#results").scrollIntoView({ behavior: "smooth" });
}
function category(i) {
  cat = cats[i];
  document
    .querySelectorAll(".chip")
    .forEach((x, k) => x.classList.toggle("on", k === i));
  cards();
}
function filters() {
  modal(
    "Filters",
    form(
      "filters",
      sel("location", "Location", locations(), loc) +
        `<label>Maximum price (₦)<input type=number min=1 name=max value="${e(max)}"></label>`,
      "Apply filters",
    ) + btn("Reset all", "resetMarket()"),
  );
}
function cards() {
  let list = data.items.filter(
    (i) =>
      i.qty &&
      (!saved || u?.saved.includes(i.id)) &&
      (!max || i.price <= +max) &&
      (!loc || loc === locations()[0] || i.location === loc) &&
      (cat === cats[0] || cat === i.category) &&
      (i.name + " " + i.location + " " + i.category)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  if (sort.startsWith("Price"))
    list.sort(
      (a, b) => (a.price - b.price) * (sort.includes("low to") ? 1 : -1),
    );
  if (sort === "Name") list.sort((a, b) => a.name.localeCompare(b.name));
  $(".grid").innerHTML =
    list
      .map(
        (i) =>
          `<article class=card onclick="detail('${i.id}')"><img src="${i.photo}" alt="${e(i.name)}">${round("heart", `event.stopPropagation();favorite('${i.id}')`, "Save " + e(i.name), u?.saved.includes(i.id) ? "liked" : "")}<div class=pad><h3>${e(i.name)}</h3><div class=muted>${ic("map-pin")}${e(i.location)}</div><div class=bar><div class=price>${naira(i.price)} <small>/ ${e(i.unit)}</small></div>${btn(ic("plus"), "", "green", "View " + e(i.name))}</div></div></article>`,
      )
      .join("") ||
    "<div class=empty>No matching produce." +
      btn("Show all produce", "resetMarket()", "wide") +
      "</div>";
}
function favorite(id) {
  if (!u) {
    pending = id;
    auth();
  } else send("save", { id });
}
let selectedRole = "Buyer";
function auth(sign = false, role = "Buyer") {
  selectedRole = role;
  modal(
    sign ? "Create account" : "Welcome back",
    form(
      sign ? "register" : "signin",
      field("email", "Email address", "", "email", 'autocomplete="email"') +
        field(
          "password",
          sign ? "Password · 8+ characters" : "Password",
          "",
          "password",
          sign
            ? 'minlength="8" autocomplete="new-password"'
            : 'autocomplete="current-password"',
        ),
      sign ? "Send verification email" : "Log in",
    ) +
      (sign
        ? ""
        : btn("Forgot password?", "resetForm()", "wide") +
          btn("Existing phone account", "legacyLogin()", "wide")) +
      btn(
        sign ? "Already registered? Log in" : "Create an account",
        `auth(${!sign})`,
        "wide",
      ) +
      (data.demo
        ? '<p>Explore with a sample account</p><div class="row flex">' +
          roles
            .map((r) => btn(r, `send('demo',{role:'${r}'})`, "outline"))
            .join("") +
          "</div><p><small>Shared demo accounts · simulated payments only. Use sample information.</small></p>"
        : ""),
  );
}

function legacyLogin() {
  modal(
    "Phone login",
    form(
      "login",
      field("phone", "Phone number", "", "tel") +
        field("password", "Password", "", "password"),
      "Log in",
    ) + btn("Use email", "auth()", "wide"),
  );
}
function resetForm() {
  modal(
    "Reset password",
    form(
      "reset",
      field("email", "Email address", "", "email"),
      "Send reset link",
    ) + btn("Back to login", "auth()", "wide"),
  );
}
function profileSetup() {
  modal(
    "Finish your profile",
    form(
      "complete",
      sel("role", "I am a", roles.slice(0, 3), selectedRole) +
        field("name", "Full name") +
        field("location", "Town and state") +
        field("phone", "Nigerian contact number", "", "tel") +
        "<small>For delivery contact only. No SMS will be sent.</small>",
      "Finish registration",
    ),
  );
}
async function emailFlow(mode, b = {}, f = dlg) {
  const buttons = f.querySelectorAll("button");
  buttons.forEach((x) => (x.disabled = true));
  try {
    const sdk = await import("/email.js");
    if (mode === "resend") {
      await sdk.resend();
      return warn("Verification email sent. Check your inbox and spam folder.");
    }
    const idToken = ["check", "complete"].includes(mode)
      ? await sdk.token()
      : await sdk.authenticate(mode, b.email.trim(), b.password);
    if (mode === "reset")
      return modal(
        "Check your inbox",
        "<p>If your account exists, follow the password reset link in your email.</p>" +
          btn("Log in", "auth()", "green wide"),
      );
    if (!idToken)
      return modal(
        "Verify your email",
        "<p>" +
          (mode === "register"
            ? "We sent a verification link to "
            : "Verification required for ") +
          e(b.email) +
          ". Open the link, then return here. If you closed this page, log in to finish.</p>" +
          btn("I verified my email", "emailFlow('check')", "green wide") +
          btn("Resend verification email", "emailFlow('resend')", "wide") +
          btn("Back to login", "auth()", "wide"),
      );
    await send("email", { idToken, ...(mode === "complete" ? b : {}) });
  } catch (err) {
    warn(
      {
        "auth/operation-not-allowed":
          "Enable Email/Password in Firebase Authentication first.",
        "auth/configuration-not-found":
          "Email sign-in is unavailable. Check Firebase settings.",
        "auth/email-already-in-use":
          "Email already registered. Log in to continue or resend verification.",
        "auth/invalid-credential": "Check your email and password.",
        "auth/invalid-email": "Enter a valid email address.",
        "auth/too-many-requests": "Please wait before trying again.",
        "auth/network-request-failed": "Check your connection and try again.",
      }[err.code] || err.message,
    );
  } finally {
    buttons.forEach((x) => (x.disabled = false));
  }
}
function about() {
  modal(
    "How it works",
    "<p><b>1 · Pick your produce</b><br>Choose a farm, quantity, delivery address and transport offer. Your wallet reserves the total.</p><p><b>2 · Arrange delivery</b><br>Once the farmer confirms, request a driver. Farmers can also book transport independently.</p><p><b>3 · Follow the trip</b><br>Chat with the team and track status in your dashboard. Delivery releases funds after commission.</p>" +
      btn("Get started", "auth(true)", "green"),
  );
}
function transport() {
  modal(
    "Farm transport",
    "<p>Move harvests to storage, markets or customers. Set your pickup time, destination and trip offer.</p>" +
      btn(
        "Request transport",
        u ? "go('desk')" : "auth(true,'Farmer')",
        "green",
      ) +
      "<p>Driving a bike, van or truck? Find requests along your route and earn per trip.</p>" +
      btn("Join as a driver", "auth(true,'Driver')", "outline"),
  );
}
function profile() {
  modal(
    u.role + " profile",
    form(
      "profile",
      field("name", "Name", u.name) + field("location", "Location", u.location),
      "Save changes",
    ) + btn("Log out", "send('logout')", "wide"),
  );
}
function alerts() {
  modal(
    "Notifications",
    u.alerts.map((x) => btn(e(x.text), `trip('${x.id}')`, "wide")).join("") +
      act("read", "", "Clear alerts", "outline"),
  );
}
function rating(id) {
  let v = user(id),
    rs = v?.reviews || [];
  return (
    e(v?.name) +
    " · " +
    (rs.length
      ? "★ " +
        (rs.reduce((t, r) => t + r.stars, 0) / rs.length).toFixed(1) +
        " (" +
        rs.length +
        ")"
      : "No ratings yet")
  );
}
const delivery = () =>
  field("destination", "Delivery address") +
  field("time", "Preferred pickup time", "", "datetime-local") +
  num("fee", "Delivery offer per trip (₦)", 3500);
function detail(id) {
  let i = item(id),
    v = user(i.farmer);
  modal(
    e(i.name),
    `<img src="${i.photo}" alt=""><div class=price>${naira(i.price)} / ${e(i.unit)}</div><p>${i.qty} available · ${e(i.location)}</p><strong>${rating(v.id)}</strong>${v.reviews.map((r) => "<p>" + r.stars + " ★ " + e(r.text) + "</p>").join("")}` +
      (!u
        ? btn("Log in to order", `pending='${id}';auth()`, "green wide")
        : u.role === "Buyer"
          ? form(
              "order",
              num("qty", "Quantity", 1) +
                delivery() +
                "<strong id=total></strong><small>Funds held until delivery. " +
                (data.demo ? "Simulated wallet." : "") +
                "</small>",
              "Place order",
              id,
            )
          : u.id === i.farmer
            ? form(
                "stock",
                num("qty", "Stock", i.qty, 0) +
                  num("price", "Price (₦)", i.price),
                "Update listing",
                id,
              )
            : "<p>Order with a buyer account.</p>"),
  );
  if ($("#total")) {
    let f = $("dialog form");
    f.qty.max = i.qty;
    f.oninput = () =>
      ($("#total").textContent =
        "Total " + naira(f.qty.value * i.price + +f.fee.value));
    f.oninput();
  }
}
function dashboard() {
  let r = u.role,
    farmer = r === "Farmer",
    driver = r === "Driver",
    admin = r === "Admin",
    done = data.jobs.filter((j) => j.status === "Delivered"),
    wallet = page === "wallet";
  main.innerHTML = `<div class="wrap compact"><div class=bar><h2>${wallet ? "Wallet" : r + " dashboard"}</h2><span class=tag>${e(u.name)}</span></div>
 <div class=box><small>${data.demo ? "Simulated funds · " : ""}Available balance</small><h2>${naira(u.balance)}</h2><div class="row flex">${wallet ? (data.demo ? ["fund", "withdraw"].map((a, k) => btn(k ? "Test payout" : "Add test funds", `balance('${a}')`, "outline")).join("") : "Payments pending setup") : btn("View wallet →", "go('wallet')")}</div></div>
 ${
   wallet
     ? "<h3>Transaction history</h3>" +
         u.ledger
           .map(
             (x) =>
               `<div class="bar box"><div>${e(x.label)}<br><small>${new Date(x.date).toLocaleString()}</small></div><b>${naira(x.value)}</b></div>`,
           )
           .join("") || ""
     : `
 ${farmer ? '<div class="row flex">' + btn("Request transport", "requestTrip()", "green") + btn("List produce", "listing()", "outline") + "</div>" : ""}
 ${admin ? `<div class=box><h3>${naira(done.reduce((t, j) => t + j.commission, 0))} commissions</h3><p>${data.users.length} users · ${done.length} completed · ${data.jobs.filter((j) => j.issue && !j.resolution).length} open disputes</p>${form("rates", num("sale", "Marketplace commission (%)", data.rates[0], 0) + num("trip", "Transport commission (%)", data.rates[1], 0), "Save rates for new orders")}</div>` : ""}
 <h3 class=section>${driver ? "Available and assigned trips" : "Orders and transport"}</h3><input placeholder="Filter by produce, route or status" aria-label="Filter jobs" value="${e(route)}" oninput="route=this.value;jobRows()"><div id=jobs></div>
 ${
   farmer
     ? "<h3>My listings</h3>" +
       data.items
         .filter((i) => i.farmer === u.id)
         .map((i) =>
           btn(e(i.name) + " · " + i.qty + " left · Edit", `detail('${i.id}')`),
         )
         .join("")
     : ""
 }
 ${admin ? "<h3>Accounts</h3>" + data.users.map((v) => "<p class=box>" + e([v.role, v.name, v.phone, v.location].join(" · ")) + "</p>").join("") : ""}`
 }</div>`;
  if (!wallet) jobRows();
}
function jobRows() {
  $("#jobs").innerHTML =
    data.jobs
      .filter((j) =>
        [j.name, j.pickup, j.destination, j.status]
          .join(" ")
          .toLowerCase()
          .includes(route.toLowerCase()),
      )
      .map(
        (j) =>
          `<div class=box><div class=bar><h3>${e(j.name)} · ${j.qty} ${e(j.unit)}</h3><span class=tag>${j.issue && !j.resolution ? "Disputed · " : ""}${j.status}</span></div><p>${e(j.pickup)} → ${e(j.destination)}</p><div class=bar><small>${e(j.time.replace("T", " "))} · Trip ${naira(j.fee)}</small>${btn("View details", `trip('${j.id}')`, "outline")}</div></div>`,
      )
      .join("") || "<p class=box>No matching trips or orders yet.</p>";
}
function balance(a) {
  modal(
    "Test wallet",
    form(
      a,
      num("amount", "Amount (₦)"),
      a === "fund" ? "Add test funds" : "Simulate withdrawal",
    ),
  );
}
function listing() {
  modal(
    "List produce",
    form(
      "list",
      field("name", "Produce") +
        sel("category", "Category", cats.slice(1)) +
        field("photo", "Photo", "", "file", 'accept="image/*"') +
        field("unit", "Unit, e.g. 20 kg bag") +
        num("qty", "Available units") +
        num("price", "Price per unit (₦)") +
        field("location", "Pickup location", u.location),
      "Publish listing",
    ),
  );
}
function requestTrip() {
  modal(
    "Request transport",
    form(
      "request",
      field("name", "Produce") +
        num("qty", "Quantity") +
        field("unit", "Unit, e.g. bag") +
        field("pickup", "Pickup address", u.location) +
        delivery() +
        "<small>The trip fee will be held in your wallet.</small>",
      "Post request",
    ),
  );
}
function trip(id) {
  let j = job(id);
  if (!j) return warn("Trip no longer available");
  current = id;
  let people = [j.farmer, j.buyer, j.driver].filter(Boolean),
    member = people.includes(u.id),
    s = j.status,
    next = {
      Placed: [j.farmer, "confirm", "Confirm order"],
      Confirmed: [j.buyer, "dispatch", "Find a driver"],
      Requested: [u.role === "Driver" && u.id, "accept", "Accept job"],
      Accepted: [j.driver, "start", "Start trip"],
      "In transit": [j.driver, "deliver", "Mark delivered"],
    }[s],
    admin = u.role === "Admin";
  modal(
    e(j.name),
    `<div id=trip><p>${e(j.pickup)} → ${e(j.destination)}</p><p>${j.qty} ${e(j.unit)} · ${e(j.time.replace("T", " "))}</p>
 <p>Produce ${naira(j.cost)} · Delivery ${naira(j.fee)}<br><small>Sale fee ${j.rates[0]}% · Driver fee ${j.rates[1]}% · Driver net ${naira(j.fee - Math.round((j.fee * j.rates[1]) / 100))}</small></p>
 ${people.map((k) => "<p>" + user(k)?.role + " · " + rating(k) + "</p>").join("")}
 <div class=box>${j.history.map((h) => "<p><strong>" + h.status + "</strong> <small>" + new Date(h.date).toLocaleString() + "</small></p>").join("")}</div>
 ${j.issue && !j.resolution ? "" : (next?.[0] === u.id ? act(next[1], id, next[2]) : "") + (["Placed", "Confirmed", "Requested"].includes(s) && (member || admin) ? act("cancel", id, "Cancel and refund", "") : "")}
 ${j.issue ? "<p>Issue · " + e(j.issue) + "</p>" + (j.resolution ? "<p>Resolution · " + e(j.resolution) + "</p>" : admin ? form("resolve", field("resolution", "Resolution"), "Resolve dispute", id) : "Under review") : ""}
 <div id=messages>${messages(j)}</div>
 ${member && people.length > 1 ? form("chat", field("message", "Group chat"), "Send message", id) : ""}
 ${
   member && s === "Delivered"
     ? people
         .filter(
           (k) =>
             k !== u.id &&
             !j.reviews.some((x) => x.by === u.id && x.target === k),
         )
         .map((k) =>
           form(
             "review",
             sel("stars", "Rate " + e(user(k).name), [5, 4, 3, 2, 1]) +
               field("review", "Review"),
             "Submit review",
             id,
             k,
           ),
         )
         .join("")
     : ""
 }
 ${member && !j.issue ? "<details class=box><summary>Report an issue</summary>" + form("issue", field("issue", "Describe the issue"), "Open dispute", id) + "</details>" : ""}</div>`,
  );
}
function messages(j) {
  return j.messages
    .map((m) => "<p><b>" + e(m.from) + "</b> " + e(m.text) + "</p>")
    .join("");
}
setInterval(async () => {
  if (!u || busy || document.hidden) return;
  let v = version;
  try {
    let d = await fetchData({});
    if (
      v !== version ||
      !d.me ||
      !u ||
      d.me.id !== u.id ||
      JSON.stringify(data) === JSON.stringify(d)
    )
      return;
    let old = job(current);
    data = d;
    u = d.me;
    if (dlg.open && $("#trip")) {
      let j = job(current);
      if (!j) {
        dlg.close();
        render();
      } else if (
        old.status !== j.status ||
        old.issue !== j.issue ||
        old.resolution !== j.resolution
      )
        trip(current);
      else $("#messages").innerHTML = messages(j);
    } else if (!dlg.open && document.activeElement.tagName !== "INPUT")
      render();
  } catch {}
}, 6000);
dlg.addEventListener("close", () => {
  if (!dlg.open && page === "desk") render();
});
send();
