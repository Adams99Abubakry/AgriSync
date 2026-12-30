const express = require("express"),
  app = express(),
  crypto = require("node:crypto"),
  db = new (require("node:sqlite").DatabaseSync)(
    process.env.DB || (process.env.VERCEL ? "/tmp/agrisync.db" : "store.db"),
  );
app.get("/", (req, res) =>
  res
    .type("html")
    .send(require("node:fs").readFileSync(__dirname + "/index.html", "utf8")),
);
app.use(express.static("public"), express.json({ limit: "1mb" }));
app.use("/icons", express.static("node_modules/lucide-static/icons"));
app.use(
  "/fonts",
  express.static("node_modules/@fontsource-variable/manrope/files"),
);
db.exec("CREATE TABLE IF NOT EXISTS state(id INTEGER PRIMARY KEY,data TEXT)");
const id = () => crypto.randomUUID(),
  load = () =>
    JSON.parse(db.prepare("SELECT data FROM state").get()?.data || "null"),
  save = (s) =>
    db
      .prepare("INSERT OR REPLACE INTO state VALUES(1,?)")
      .run(JSON.stringify(s));
const demo = process.env.DEMO !== "0",
  hash = (p, s) => crypto.scryptSync(p, s, 64).toString("hex");
function account(role, name, phone, location, password) {
  let uid = id();
  return {
    id: uid,
    role,
    name,
    phone,
    location,
    password: password && hash(password, uid),
    balance: demo ? 500000 : 0,
    ledger: [],
    alerts: [],
    saved: [],
  };
}
if (!load()) {
  let users = [],
    items = [];
  if (demo) {
    users = ["Farmer", "Buyer", "Driver", "Admin"].map((r, i) =>
      account(
        r,
        ["Amina Yusuf", "David Okoro", "Musa Bello", "Operations"][i],
        String(i),
        "Abuja",
      ),
    );
    items = [
      "Roma Tomatoes",
      "Sweet Corn",
      "Bell Peppers",
      "White Yam",
      "Fresh Spinach",
      "Local Rice",
      "Red Onions",
      "Green Plantain",
    ].map((name, i) => ({
      id: id(),
      name,
      photo: "/" + i + ".jpg",
      farmer: users[0].id,
      category: [
        "Vegetables",
        "Grains",
        "Vegetables",
        "Tubers",
        "Vegetables",
        "Grains",
        "Vegetables",
        "Fruits",
      ][i],
      location: [
        "Zaria, Kaduna",
        "Gwagwalada, Abuja",
        "Jos, Plateau",
        "Makurdi, Benue",
        "Kuje, Abuja",
        "Lafia, Nasarawa",
        "Kano, Kano",
        "Lokoja, Kogi",
      ][i],
      price: [18500, 7500, 12000, 4500, 1500, 65000, 28000, 6500][i],
      unit: [
        "basket (25 kg)",
        "dozen",
        "basket (10 kg)",
        "tuber",
        "bundle",
        "bag (50 kg)",
        "bag (25 kg)",
        "bunch",
      ][i],
      qty: 24 + i,
    }));
  } else if (process.env.ADMIN_PASSWORD)
    users.push(
      account(
        "Admin",
        "Operations",
        process.env.ADMIN_PHONE || "08000000000",
        "Abuja",
        process.env.ADMIN_PASSWORD,
      ),
    );
  save({ users, items, jobs: [], sessions: {}, rates: [5, 10] });
}
function check(ok, message = "Action unavailable") {
  if (!ok) throw Error(message);
}
const parties = (j) => [j.farmer, j.driver, j.buyer].filter(Boolean);
const { verifyEmail } = require("./firebase");
const { allow } = require("./verify");
const pool = process.env.DATABASE_URL
  ? new (require("pg").Pool)({
      connectionString: process.env.DATABASE_URL,
      max: 3,
    })
  : null;
app.post("/api", async (req, res) => {
  let conn;
  res.set("Cache-Control", "no-store");
  try {
    check(req.is("json"));
    let b = req.body,
      a = b.action;
    const ip = req.headers["x-real-ip"] || req.ip;
    if (["login", "email"].includes(a)) allow(ip + a, 25);
    const identity = a === "email" ? await verifyEmail(b) : null;
    if (a === "signup" || a === "otp")
      throw Error("Please refresh to use email registration.");
    let s;
    if (pool) {
      conn = await pool.connect();
      await conn.query(
        "CREATE TABLE IF NOT EXISTS agrisync (id integer PRIMARY KEY, data jsonb NOT NULL)",
      );
      await conn.query("BEGIN");
      await conn.query(
        "INSERT INTO agrisync VALUES (1,$1) ON CONFLICT DO NOTHING",
        [load()],
      );
      s = (await conn.query("SELECT data FROM agrisync WHERE id=1 FOR UPDATE"))
        .rows[0].data;
    } else s = load();
    let { users, items, jobs, sessions } = s,
      token = req.headers.cookie?.match(/(?:^|; )session=([a-f0-9-]+)/)?.[1],
      session = sessions[token],
      get = (k) => users.find((v) => v.id === k),
      u = session?.expires > Date.now() && get(session.uid);
    const str = (k, n = 120) => {
        let v = b[k];
        check(typeof v == "string" && v.trim() && v.length <= n, "Check " + k);
        return v.trim();
      },
      num = (k, max = 100000000, min = 1) => {
        let v = Number(b[k]);
        check(Number.isInteger(v) && v >= min && v <= max, "Check " + k);
        return v;
      };
    function money(v, value, label) {
      check(v.balance + value >= 0, "Insufficient wallet funds");
      v.balance += value;
      v.ledger.unshift({ value, label, date: Date.now() });
    }
    if (["email", "login", "demo"].includes(a)) {
      if (a === "demo") {
        check(demo);
        u = users.find(
          (v) => v.role === b.role && !v.password && !v.firebaseUid,
        );
      } else {
        if (identity) {
          u = users.find((v) => v.firebaseUid === identity.firebaseUid);
          if (!u) {
            if (!b.role) {
              if (conn) await conn.query("COMMIT");
              return res.json({ needsProfile: true });
            }
            check(
              ["Farmer", "Driver", "Buyer"].includes(b.role),
              "Choose a valid role",
            );
            const phone = str("phone")
              .replace(/[ ()-]/g, "")
              .replace(/^0/, "+234");
            check(
              /^\+234[789]\d{9}$/.test(phone),
              "Enter a Nigerian mobile number.",
            );
            u = account(b.role, str("name"), phone, str("location"));
            users.push(u);
          }
          Object.assign(u, identity);
        } else {
          const phone = str("phone"),
            p = str("password", 200);
          u = users.find(
            (v) =>
              v.password &&
              (v.phone === phone || v.phone === phone.replace(/^0/, "+234")),
          );
          check(u && u.password === hash(p, u.id), "Invalid login");
        }
      }
      check(u);
      for (let k in sessions)
        if (sessions[k].expires < Date.now()) delete sessions[k];
      delete sessions[token];
      token = id();
      sessions[token] = { uid: u.id, expires: Date.now() + 604800000 };
      res.cookie("session", token, {
        httpOnly: true,
        sameSite: "lax",
        maxAge: 604800000,
      });
    } else if (a === "logout") {
      delete sessions[token];
      u = null;
    } else if (a) {
      check(u, "Sign in first");
      let me = u.id,
        role = u.role,
        admin = role === "Admin",
        i = items.find((x) => x.id === b.id),
        j = jobs.find((x) => x.id === b.id);
      if (a === "save") {
        check(i);
        u.saved = u.saved.includes(i.id)
          ? u.saved.filter((x) => x !== i.id)
          : [...u.saved, i.id];
      } else if (a === "read") u.alerts = [];
      else if (a === "profile") {
        u.name = str("name");
        u.location = str("location");
      } else if (a === "rates") {
        check(admin);
        s.rates = [num("sale", 100, 0), num("trip", 100, 0)];
      } else if (a === "fund") {
        check(demo);
        money(u, num("amount"), "Test deposit");
      } else if (a === "withdraw") {
        check(demo);
        money(u, -num("amount"), "Test payout");
      } else if (a === "stock") {
        check(i?.farmer === me);
        i.qty = num("qty", 100000, 0);
        i.price = num("price");
      } else if (a === "list") {
        check(
          role === "Farmer" &&
            /^data:image\/(jpeg|webp|png);base64,/.test(b.photo),
          "Add a produce photo",
        );
        items.unshift({
          id: id(),
          farmer: me,
          name: str("name"),
          category: str("category"),
          photo: b.photo,
          unit: str("unit"),
          location: str("location"),
          qty: num("qty", 100000),
          price: num("price"),
        });
      } else {
        let note = "";
        if (a === "order" || a === "request") {
          let sale = a === "order",
            qty = num("qty", 100000);
          check(
            sale ? role === "Buyer" && i && i.qty >= qty : role === "Farmer",
            "Check account role and available stock",
          );
          if (sale) i.qty -= qty;
          j = {
            id: id(),
            item: sale ? i.id : null,
            farmer: sale ? i.farmer : me,
            buyer: sale ? me : null,
            name: sale ? i.name : str("name"),
            qty,
            unit: sale ? i.unit : str("unit"),
            pickup: sale ? i.location : str("pickup"),
            destination: str("destination"),
            time: str("time"),
            fee: num("fee"),
            cost: sale ? qty * i.price : 0,
            status: sale ? "Placed" : "Requested",
            messages: [],
            history: [],
            reviews: [],
            rates: s.rates,
          };
          money(u, -j.cost - j.fee, "Held · " + j.name);
          jobs.unshift(j);
        } else {
          check(j);
          let payer = j.buyer || j.farmer,
            member = parties(j).includes(me);
          if (a === "chat") {
            check(member);
            j.messages.push({ from: u.name, text: str("message", 600) });
            note = "New message";
          } else if (a === "issue") {
            check(member && !j.issue);
            j.issue = str("issue", 500);
            note = "Dispute opened";
          } else if (a === "resolve") {
            check(admin && j.issue);
            j.resolution = str("resolution", 500);
            note = "Dispute resolved";
          } else if (a === "review") {
            check(
              member &&
                j.status === "Delivered" &&
                parties(j).includes(b.target) &&
                b.target !== me &&
                !j.reviews.some((r) => r.by === me && r.target === b.target),
            );
            j.reviews.push({
              by: me,
              target: b.target,
              stars: num("stars", 5),
              text: str("review"),
            });
            note = "New review";
          } else {
            check(!j.issue || j.resolution, "Under review");
            if (a === "cancel") {
              check(
                ["Placed", "Confirmed", "Requested"].includes(j.status) &&
                  (payer === me || j.farmer === me || admin),
              );
              j.status = "Cancelled";
              money(get(payer), j.cost + j.fee, "Refund · " + j.name);
              if (j.item) items.find((x) => x.id === j.item).qty += j.qty;
            } else if (a === "confirm") {
              check(j.farmer === me && j.status === "Placed");
              j.status = "Confirmed";
            } else if (a === "dispatch") {
              check(j.buyer === me && j.status === "Confirmed");
              j.status = "Requested";
            } else if (a === "accept") {
              check(role === "Driver" && j.status === "Requested");
              j.driver = me;
              j.status = "Accepted";
            } else if (a === "start") {
              check(j.driver === me && j.status === "Accepted");
              j.status = "In transit";
            } else if (a === "deliver") {
              check(j.driver === me && j.status === "In transit");
              j.status = "Delivered";
              let sale = Math.round((j.cost * j.rates[0]) / 100),
                trip = Math.round((j.fee * j.rates[1]) / 100);
              j.commission = sale + trip;
              if (j.cost)
                money(get(j.farmer), j.cost - sale, "Sale · " + j.name);
              money(u, j.fee - trip, "Delivery · " + j.name);
            } else check(false);
          }
        }
        if (!note) j.history.push({ status: j.status, date: Date.now() });
        for (let v of users)
          if (
            v !== u &&
            (parties(j).includes(v.id) ||
              (!note && j.status === "Requested" && v.role === "Driver") ||
              (a === "issue" && v.role === "Admin"))
          )
            v.alerts.unshift({
              id: j.id,
              text: j.name + " · " + (note || j.status),
            });
      }
    }
    if (conn) {
      if (a) await conn.query("UPDATE agrisync SET data=$1 WHERE id=1", [s]);
      await conn.query("COMMIT");
    } else if (a) save(s);
    const admin = u?.role === "Admin";
    res.json({
      authProvider: "firebase-email",
      demo,
      rates: s.rates,
      me: u ? { ...u, password: undefined } : null,
      items,
      users: users
        .filter(
          (v) =>
            admin ||
            v.role === "Farmer" ||
            v.role === "Driver" ||
            jobs.some(
              (j) => parties(j).includes(u?.id) && parties(j).includes(v.id),
            ),
        )
        .map(({ id, name, location, role, phone }) => ({
          id,
          name,
          location,
          role,
          phone: admin && !demo ? phone : undefined,
          reviews: jobs.flatMap((j) =>
            j.reviews
              .filter((r) => r.target === id)
              .map(({ stars, text }) => ({ stars, text })),
          ),
        })),
      jobs: u
        ? jobs.flatMap((j) =>
            admin || parties(j).includes(u.id)
              ? [j]
              : u.role === "Driver" &&
                  j.status === "Requested" &&
                  (!j.issue || j.resolution)
                ? [
                    {
                      ...j,
                      messages: [],
                      issue: null,
                      resolution: null,
                      buyer: null,
                    },
                  ]
                : [],
          )
        : [],
    });
  } catch (e) {
    if (conn) await conn.query("ROLLBACK").catch(() => {});
    res.status(400).json({ error: e.code ? "Service unavailable" : e.message });
  } finally {
    conn?.release();
  }
});
module.exports = app;
if (require.main === module) app.listen(process.env.PORT || 3000, "0.0.0.0");
