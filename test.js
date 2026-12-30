const assert = require("node:assert/strict");
process.env.DB = ":memory:";
process.env.DEMO = "1";
delete process.env.DATABASE_URL;

const server = require("./server").listen(0, async () => {
  try {
    function client() {
      let cookie = "";
      return async (action, props = {}, fail = false) => {
        let r = await fetch(
          "http://localhost:" + server.address().port + "/api",
          {
            method: "POST",
            headers: { "Content-Type": "application/json", cookie },
            body: JSON.stringify({ action, ...props }),
          },
        );
        cookie = r.headers.get("set-cookie")?.split(";")[0] || cookie;
        let d = await r.json();
        assert.equal(r.ok, !fail, action + " " + d.error);
        return d;
      };
    }
    let buyer = client(),
      farmer = client(),
      driver = client(),
      admin = client();
    let { items } = await buyer("demo", { role: "Buyer" });
    await farmer("demo", { role: "Farmer" });
    await driver("demo", { role: "Driver" });
    await admin("demo", { role: "Admin" });
    let order = {
      id: items[0].id,
      qty: 1,
      fee: 4000,
      time: "2030-01-01T12:00",
      destination: "Abuja",
    };
    let { id } = (await buyer("order", order)).jobs[0];
    await buyer("confirm", { id }, true);
    await farmer("confirm", { id });
    await buyer("dispatch", { id });
    await driver("accept", { id });
    await driver("accept", { id }, true);
    await farmer("chat", { id, message: "Ready" });
    await driver("start", { id });
    let d = await driver("deliver", { id });
    assert.equal(d.me.balance, 503600);
    assert.equal(d.jobs[0].commission, 1325);
    await driver("deliver", { id }, true);
    await buyer("review", { id, stars: 5, review: "Great", target: d.me.id });
    await buyer("issue", { id, issue: "Check" });
    await admin("resolve", { id, resolution: "Checked" });
    let request = (
      await farmer("request", {
        ...order,
        name: "Yam",
        unit: "bag",
        pickup: "Jos",
      })
    ).jobs[0];
    assert.equal(
      (await farmer("cancel", { id: request.id })).me.balance,
      517575,
    );
    const test = client();
    await test("email", {}, true);
    await test("email", { idToken: "fake" }, true);
    const claims = {
      sub: "test",
      firebase: { sign_in_provider: "password" },
      email: "user@example.com",
      email_verified: false,
    };
    require("./firebase").decode = async () => claims;
    const token = { idToken: "mock" };
    await test("email", token, true);
    claims.email_verified = true;
    assert.equal((await test("email", token)).needsProfile, true);
    const profile = {
      ...token,
      phone: "08012340000",
      name: "Test",
      location: "Jos",
    };
    await test("email", { ...profile, role: "Admin" }, true);
    const result = await test("email", { ...profile, role: "Buyer" });
    assert.equal(result.me.email, claims.email);
    await test("logout");
    const signed = await test("email", { ...token, role: "Admin" });
    assert.equal(result.me.id, signed.me.id);
    assert.equal(signed.me.role, "Buyer");
    assert.notEqual(
      (await buyer("demo", { role: "Buyer" })).me.id,
      result.me.id,
    );
    console.log(
      "Role, delivery, commission, refund, dispute and auth tests passed",
    );
  } finally {
    server.close();
  }
});
