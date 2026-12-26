// Project tổng hợp: người học tự dựng một service, app chấm bằng HTTP từ bên ngoài.
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";

const SECRET = "capstone-secret", ADMIN = "capstone-admin";
const reference = readFileSync(new URL("../../reference/capstone/Program.cs", import.meta.url), "utf8");

const CONTRACT = `CẤU HÌNH (biến môi trường, trong ngoặc là giá trị bộ kiểm tra dùng)
  ADMIN_KEY        khóa cho /admin/*           (${ADMIN})
  PAYMENT_SECRET   khóa HMAC của webhook       (${SECRET})
  EVENT_SINK_URL   nơi nhận event              (http://localhost:5099/events)

SỨC KHỎE
  GET /health/live     200 {"status":"ok","instance":"..."}   instance đổi mỗi lần process khởi động
  GET /health/ready    200 khi database dùng được, 503 khi không

ĐĂNG NHẬP GIẢ LẬP
  POST /login          {"customerId":"c1"}  ->  200 {"token":"..."}
  Mọi API /orders cần header  Authorization: Bearer <token>
  Thiếu token, sai chữ ký hoặc hết hạn  ->  401

SẢN PHẨM
  POST /admin/products   header X-Admin-Key
                         {"sku":"A","name":"Áo","price":199000,"stock":10}  ->  201
                         sai khóa  ->  401
  GET  /products/{sku}   200 {"sku","name","price","stock"}  |  404

ĐƠN HÀNG
  POST /orders           header Idempotency-Key bắt buộc
                         {"items":[{"sku":"A","quantity":2}]}
    201  header Location, body {"id","status":"pending","total","items":[{"sku","quantity","unitPrice"}]}
    400  thiếu key, body sai, quantity ngoài 1..100, sku không tồn tại
    409  không đủ hàng
    422  key đã dùng cho nội dung khác
    Gửi lại cùng key và cùng nội dung: trả lại đúng đơn cũ, 200 hoặc 201
  GET  /orders/{id}      200  |  404, kể cả khi đơn là của người khác
  GET  /orders?limit=20&cursor=...
    200 {"items":[...],"nextCursor":"..." hoặc null}, đơn mới nhất trước, limit từ 1 tới 100
  POST /orders/{id}/cancel
    200 {"status":"cancelled",...}, hàng trả về kho. Hủy lại vẫn 200, không cộng kho lần nữa
    409 khi đơn đã thanh toán

THANH TOÁN
  POST /webhooks/payments   header X-Signature: sha256=<hex HMAC-SHA256 của body thô>
                            {"eventId":"...","orderId":"...","amount":398000}
    401  chữ ký sai
    422  amount khác total, đơn không đổi
    200  các trường hợp còn lại, kể cả eventId gửi trùng
    đơn pending    ->  status "paid", phát event OrderPaid
    đơn cancelled  ->  status "refund_required", phát event RefundRequired

EVENT PHÁT RA
  POST tới EVENT_SINK_URL  {"id","type","orderId","occurredAt"}
  Nơi nhận không trả 2xx hoặc không kết nối được: gửi lại với cùng id, lần thử lại đầu trong 2 giây,
  khoảng cách giữa hai lần không quá 10 giây

CHUNG
  Lỗi 4xx, 5xx trả application/problem+json, không lộ stack trace
  Response có header X-Correlation-Id: giữ giá trị client gửi, không có thì tự sinh`;

/** Hàm trợ giúp cho kịch bản kiểm tra. */
function setup({ call, expect, sink, run, sleep, memo }) {
  let n = 0;
  const uid = (p) => `${p}-${run}-${++n}`;
  const tokens = new Map();
  const as = async (customer) => {
    if (!tokens.has(customer)) { const r = expect.status(200, await call("POST", "/login", { json: { customerId: customer } }), "POST /login"); expect.ok(typeof r.json?.token === "string", "POST /login phải trả về token."); tokens.set(customer, r.json.token); }
    return { authorization: `Bearer ${tokens.get(customer)}` };
  };
  const product = async (stock, price = 1000, sku = uid("SKU")) => { expect.status(201, await call("POST", "/admin/products", { json: { sku, name: "Hàng thử", price, stock }, headers: { "x-admin-key": ADMIN } }), "POST /admin/products"); return sku; };
  const stock = async (sku) => expect.status(200, await call("GET", `/products/${sku}`), `GET /products/${sku}`).json.stock;
  const place = async (customer, items, key = uid("key")) => call("POST", "/orders", { json: { items }, headers: { ...await as(customer), "idempotency-key": key } });
  const placed = async (customer, items, key) => expect.status([200, 201], await place(customer, items, key), "POST /orders").json;
  const read = async (customer, id) => call("GET", `/orders/${id}`, { headers: await as(customer) });
  const cancel = async (customer, id) => call("POST", `/orders/${id}/cancel`, { headers: await as(customer) });
  const pay = async (order, { eventId = uid("evt"), amount = order.total, secret = SECRET, tamper = false } = {}) => {
    const raw = JSON.stringify({ eventId, orderId: order.id, amount }, null, 1);
    return call("POST", "/webhooks/payments", { raw: tamper ? raw.replace(/\n/g, "") : raw, headers: { "x-signature": `sha256=${createHmac("sha256", secret).update(raw).digest("hex")}` } });
  };
  return { call, expect, sink, sleep, memo, uid, as, product, stock, place, placed, read, cancel, pay };
}

const BASE = "Nền tảng", ORDER = "Đặt hàng", RACE = "Đồng thời", PAY = "Thanh toán và event", SEC = "Bảo mật và lỗi";

const CHECKS = [
  { group: BASE, name: "live và ready trả 200, instance có giá trị", why: "Orchestrator dùng live để quyết định restart và ready để quyết định gửi traffic. Hai câu hỏi khác nhau nên cần hai endpoint.",
    async run({ call, expect }) { const l = expect.status(200, await call("GET", "/health/live"), "GET /health/live"); expect.ok(l.json?.instance, "live cần trường instance để bộ kiểm tra biết process đã khởi động lại."); expect.status(200, await call("GET", "/health/ready"), "GET /health/ready"); } },
  { group: BASE, name: "Tạo và đọc sản phẩm", why: "Giá là số nguyên đồng. Đọc sản phẩm không tồn tại phải ra 404, không phải 200 với null.",
    async run({ call, expect, product }) { const sku = await product(7, 199000); const r = expect.status(200, await call("GET", `/products/${sku}`), "GET /products/{sku}"); expect.equal([sku, 199000, 7], [r.json.sku, r.json.price, r.json.stock], "sku, price, stock"); expect.status(404, await call("GET", "/products/khong-co"), "Sản phẩm không tồn tại"); } },
  { group: BASE, name: "Giữ X-Correlation-Id của client, tự sinh khi thiếu", why: "Khi khách báo lỗi, mã này nối được log của mọi service trong một request.",
    async run({ call, expect }) { const r = await call("GET", "/products/khong-co", { headers: { "x-correlation-id": "abc-123" } }); expect.equal("abc-123", r.headers["x-correlation-id"], "X-Correlation-Id trả về"); expect.ok((await call("GET", "/health/live")).headers["x-correlation-id"], "Client không gửi thì service phải tự sinh."); } },

  { group: ORDER, name: "Đặt hàng: tính tiền theo giá ở server, trừ kho, có Location", why: "Client chỉ gửi sku và số lượng. Giá lấy từ database tại lúc đặt và lưu lại trong đơn.",
    async run({ expect, product, place, stock, read }) { const a = await product(10, 199000), b = await product(5, 50000); const r = expect.status(201, await place("c1", [{ sku: a, quantity: 2 }, { sku: b, quantity: 1 }]), "POST /orders"); expect.equal(["pending", 448000], [r.json.status, r.json.total], "status và total"); expect.ok(r.headers.location?.includes(r.json.id), "201 cần header Location trỏ tới đơn vừa tạo."); expect.equal([8, 4], [await stock(a), await stock(b)], "tồn kho sau khi đặt"); const g = expect.status(200, await read("c1", r.json.id), "GET /orders/{id}"); expect.equal(448000, g.json.total, "total khi đọc lại"); } },
  { group: ORDER, name: "Input sai trả 400 và không đụng tới kho", why: "Số lượng âm mà lọt qua sẽ cộng thêm hàng vào kho. Kiểm tra trước khi ghi bất cứ thứ gì.",
    async run({ call, expect, product, place, as, stock }) { const s = await product(10); for (const [items, what] of [[[], "items rỗng"], [[{ sku: s, quantity: 0 }], "quantity 0"], [[{ sku: s, quantity: -5 }], "quantity âm"], [[{ sku: s, quantity: 101 }], "quantity 101"], [[{ sku: s, quantity: 1 }, { sku: "khong-co", quantity: 1 }], "sku không tồn tại"]]) expect.status(400, await place("c1", items), what); expect.status(400, await call("POST", "/orders", { json: { items: [{ sku: s, quantity: 1 }] }, headers: await as("c1") }), "Thiếu Idempotency-Key"); expect.equal(10, await stock(s), "tồn kho sau các request sai"); } },
  { group: ORDER, name: "Một món hết hàng thì cả đơn không được lưu", why: "Đơn hai món mà món sau hết hàng: món đầu phải được trả lại. Đó là lý do cần transaction.",
    async run({ expect, product, place, stock }) { const a = await product(5), b = await product(1); expect.status(409, await place("c1", [{ sku: a, quantity: 2 }, { sku: b, quantity: 2 }]), "Không đủ hàng"); expect.status(409, await place("c1", [{ sku: b, quantity: 2 }, { sku: a, quantity: 2 }]), "Không đủ hàng, đổi thứ tự dòng"); expect.equal([5, 1], [await stock(a), await stock(b)], "tồn kho sau khi đơn bị từ chối"); } },
  { group: ORDER, name: "Gửi lại cùng Idempotency-Key không tạo đơn mới", why: "Client bị timeout sẽ gửi lại. Key gắn với khách hàng và nội dung: cùng nội dung thì trả đơn cũ, khác nội dung thì báo lỗi, khách khác thì không liên quan.",
    async run({ expect, product, place, placed, stock, uid }) { const s = await product(10), key = uid("key"); const first = await placed("c1", [{ sku: s, quantity: 1 }], key), again = await placed("c1", [{ sku: s, quantity: 1 }], key); expect.equal(first.id, again.id, "id của lần gửi lại"); expect.status(422, await place("c1", [{ sku: s, quantity: 3 }], key), "Cùng key, khác nội dung"); const other = await placed("c2", [{ sku: s, quantity: 1 }], key); expect.ok(other.id !== first.id, "Khách c2 dùng trùng key lại nhận được đơn của c1."); expect.equal(8, await stock(s), "tồn kho"); } },
  { group: ORDER, name: "Phân trang không lặp, không sót khi có đơn mới chen vào", why: "Phân trang bằng số trang (OFFSET) bị lệch khi có dòng mới ở đầu danh sách. Con trỏ theo khóa thì không.",
    async run({ call, expect, product, placed, as, uid }) { const c = uid("khach"), s = await product(50), ids = []; for (let i = 0; i < 7; i++) ids.push((await placed(c, [{ sku: s, quantity: 1 }])).id); const list = async (q) => expect.status(200, await call("GET", `/orders?${q}`, { headers: await as(c) }), "GET /orders").json; const p1 = await list("limit=3"); expect.equal(ids.slice(-3).reverse(), p1.items.map((x) => x.id), "trang 1, mới nhất trước"); expect.ok(p1.nextCursor, "Còn dữ liệu thì nextCursor phải có giá trị."); await placed(c, [{ sku: s, quantity: 1 }]); const seen = p1.items.map((x) => x.id); let cur = p1.nextCursor, guard = 0; while (cur && guard++ < 10) { const p = await list(`limit=3&cursor=${encodeURIComponent(cur)}`); seen.push(...p.items.map((x) => x.id)); cur = p.nextCursor; } expect.equal([...ids].reverse(), seen, "các đơn đọc được qua mọi trang"); expect.status(400, await call("GET", "/orders?limit=5000", { headers: await as(c) }), "limit=5000"); } },

  { group: RACE, name: "40 người mua 10 sản phẩm: đúng 10 đơn thành công", why: "Đọc tồn rồi mới trừ sẽ bán vượt. Kiểm tra và trừ phải nằm trong một câu lệnh, hoặc giữ khóa dòng. Người đến sau nhận 409, không phải 500.",
    async run({ expect, product, place, stock, as }) { const s = await product(10); await Promise.all(Array.from({ length: 40 }, (_, i) => as(`r${i}`))); const all = await Promise.all(Array.from({ length: 40 }, (_, i) => place(`r${i}`, [{ sku: s, quantity: 1 }]))); const count = (x) => all.filter((r) => r.status === x).length; expect.equal({ "201": 10, "409": 30 }, { "201": count(201), "409": count(409) }, "số response theo mã"); expect.equal(0, await stock(s), "tồn kho cuối"); } },
  { group: RACE, name: "10 request cùng key tới cùng lúc chỉ tạo một đơn", why: "Kiểm tra key đã tồn tại chưa rồi mới ghi vẫn hở. Cần ràng buộc unique trong database, và lần đụng ràng buộc phải trả lại đơn đã có thay vì 500.",
    async run({ expect, product, place, stock, uid, as }) { const s = await product(10), key = uid("key"); await as("c1"); const all = await Promise.all(Array.from({ length: 10 }, () => place("c1", [{ sku: s, quantity: 1 }], key))); const bad = all.find((r) => ![200, 201].includes(r.status)); expect.ok(!bad, `Có response ${bad?.status}: ${bad?.body.slice(0, 200)}`); expect.equal(1, new Set(all.map((r) => r.json.id)).size, "số đơn khác nhau"); expect.equal(9, await stock(s), "tồn kho"); } },
  { group: RACE, name: "Đơn A rồi B và đơn B rồi A chạy song song không lỗi", why: "Hai transaction khóa hai dòng theo thứ tự ngược nhau sẽ deadlock. Xếp các dòng theo một thứ tự cố định trước khi cập nhật.",
    async run({ expect, product, place, stock, as }) { const a = await product(100), b = await product(100); await Promise.all([as("d1"), as("d2")]); const all = await Promise.all(Array.from({ length: 24 }, (_, i) => place(i % 2 ? "d1" : "d2", i % 2 ? [{ sku: a, quantity: 1 }, { sku: b, quantity: 1 }] : [{ sku: b, quantity: 1 }, { sku: a, quantity: 1 }]))); const bad = all.find((r) => r.status !== 201); expect.ok(!bad, `Có response ${bad?.status}: ${bad?.body.slice(0, 200)}`); expect.equal([76, 76], [await stock(a), await stock(b)], "tồn kho"); } },
  { group: RACE, name: "Hủy đơn 8 lần cùng lúc chỉ trả kho một lần", why: "Chỉ request thực sự đổi trạng thái từ pending sang cancelled mới được cộng kho. Dựa vào số dòng bị đổi, không dựa vào giá trị đã đọc trước đó.",
    async run({ expect, product, placed, cancel, stock }) { const s = await product(5), o = await placed("c1", [{ sku: s, quantity: 2 }]); const all = await Promise.all(Array.from({ length: 8 }, () => cancel("c1", o.id))); const bad = all.find((r) => r.status !== 200); expect.ok(!bad, `Có response ${bad?.status}: ${bad?.body.slice(0, 200)}`); expect.equal(5, await stock(s), "tồn kho sau khi hủy"); } },
  { group: RACE, name: "Hủy và thanh toán cùng lúc luôn ra một kết cục nhất quán", why: "Dù bên nào tới trước, tiền đã thu thì đơn phải là paid hoặc refund_required. Nếu ra cancelled nghĩa là có người mất tiền mà không ai biết.",
    async run({ expect, product, placed, cancel, pay, read, stock }) { for (let i = 0; i < 6; i++) { const s = await product(1), o = await placed("c1", [{ sku: s, quantity: 1 }]); const [c, p] = await Promise.all([cancel("c1", o.id), pay(o)]); expect.status(200, p, "Webhook"); expect.status([200, 409], c, "Hủy"); const st = (await read("c1", o.id)).json.status; expect.equal(c.status === 200 ? "refund_required" : "paid", st, "trạng thái cuối"); expect.equal(st === "paid" ? 0 : 1, await stock(s), `tồn kho khi đơn là ${st}`); } } },

  { group: PAY, name: "Thanh toán hợp lệ chuyển đơn sang paid và phát OrderPaid", why: "Event phải có id, type, orderId và tới nơi nhận trong vài giây.",
    async run({ expect, product, placed, pay, read, sink, cancel }) { const s = await product(5), o = await placed("c1", [{ sku: s, quantity: 1 }]); expect.status(200, await pay(o), "Webhook"); expect.equal("paid", (await read("c1", o.id)).json.status, "status"); await expect.until(() => sink.for(o.id).length > 0, 8000, "Sau 8 giây chưa thấy event nào ở http://localhost:5099/events."); const e = sink.for(o.id)[0].event; expect.equal("OrderPaid", e.type, "type"); expect.ok(e.id, "Event cần id để nơi nhận loại được bản trùng."); expect.status(409, await cancel("c1", o.id), "Hủy đơn đã trả tiền"); } },
  { group: PAY, name: "Webhook gửi trùng chỉ có tác dụng một lần", why: "Cổng thanh toán nào cũng gửi lại webhook. Lưu eventId với ràng buộc unique, trong cùng transaction với việc đổi trạng thái.",
    async run({ expect, product, placed, pay, sink, sleep, uid }) { const s = await product(5), o = await placed("c1", [{ sku: s, quantity: 1 }]), eventId = uid("evt"); const all = await Promise.all(Array.from({ length: 6 }, () => pay(o, { eventId }))); const bad = all.find((r) => r.status !== 200); expect.ok(!bad, `Có response ${bad?.status}: ${bad?.body.slice(0, 200)}`); expect.status(200, await pay(o, { eventId }), "Gửi lại sau đó"); await expect.until(() => sink.for(o.id).length > 0, 8000, "Không thấy event OrderPaid."); await sleep(1500); expect.equal(1, new Set(sink.for(o.id).map((x) => x.event.id)).size, "số event khác nhau"); } },
  { group: PAY, name: "Tiền tới sau khi đơn đã hủy thì chuyển sang refund_required", why: "Thứ tự ngoài đời không theo ý mình. Bỏ qua webhook này là giữ tiền của khách mà không có đơn.",
    async run({ expect, product, placed, pay, cancel, read, sink }) { const s = await product(5), o = await placed("c1", [{ sku: s, quantity: 1 }]); expect.status(200, await cancel("c1", o.id), "Hủy"); expect.status(200, await pay(o), "Webhook"); expect.equal("refund_required", (await read("c1", o.id)).json.status, "status"); await expect.until(() => sink.for(o.id).some((x) => x.event.type === "RefundRequired"), 8000, "Không thấy event RefundRequired."); } },
  { group: PAY, name: "Chữ ký sai, body bị sửa hoặc sai số tiền đều không đổi đơn", why: "Chữ ký tính trên byte gốc của body. Đọc thành object rồi serialize lại sẽ ra chuỗi khác và vừa từ chối nhầm vừa dễ bị lách.",
    async run({ expect, product, placed, pay, read }) { const s = await product(5), o = await placed("c1", [{ sku: s, quantity: 1 }]); expect.status(401, await pay(o, { secret: "sai" }), "Khóa sai"); expect.status(401, await pay(o, { tamper: true }), "Body bị sửa sau khi ký"); expect.status(422, await pay(o, { amount: o.total - 1 }), "Sai số tiền"); expect.equal("pending", (await read("c1", o.id)).json.status, "status"); expect.status(200, await pay(o), "Webhook đúng sau đó"); } },
  { group: PAY, name: "Nơi nhận lỗi hai lần, event vẫn tới với cùng id", why: "Outbox chỉ có ích khi việc gửi được thử lại. Cùng một sự kiện phải giữ nguyên id qua các lần gửi.",
    async run({ expect, product, placed, pay, sink }) { const s = await product(5), o = await placed("c1", [{ sku: s, quantity: 1 }]); sink.decide = (e, k) => (e.orderId === o.id && k.for(o.id).length < 2 ? 503 : 200); expect.status(200, await pay(o), "Webhook phải thành công dù nơi nhận event đang lỗi"); await expect.until(() => sink.for(o.id).some((x) => x.status === 200), 20_000, () => `Sau 20 giây event vẫn chưa được gửi lại thành công (đã nhận ${sink.for(o.id).length} lần).`); expect.equal(1, new Set(sink.for(o.id).map((x) => x.event.id)).size, "số id khác nhau qua các lần gửi"); } },

  { group: SEC, name: "Không có token hợp lệ thì 401", why: "Token bị sửa một ký tự ở phần nội dung phải bị từ chối. Tự giải mã base64 rồi tin luôn là lỗi hay gặp.",
    async run({ call, expect, as }) { expect.status(401, await call("GET", "/orders"), "Không có token"); const t = (await as("c1")).authorization.slice(7), p = t.split("."); expect.status(401, await call("GET", "/orders", { headers: { authorization: "Bearer abc" } }), "Token rác"); if (p.length === 3) { const forged = JSON.parse(Buffer.from(p[1], "base64url")); for (const k of Object.keys(forged)) if (forged[k] === "c1") forged[k] = "c2"; const body = Buffer.from(JSON.stringify(forged)).toString("base64url"); expect.status(401, await call("GET", "/orders", { headers: { authorization: `Bearer ${p[0]}.${body}.${p[2]}` } }), "Token bị đổi thành khách khác"); expect.status(401, await call("GET", "/orders", { headers: { authorization: `Bearer ${Buffer.from('{"alg":"none","typ":"JWT"}').toString("base64url")}.${body}.` } }), "Token alg none"); } } },
  { group: SEC, name: "Không xem và không hủy được đơn của người khác", why: "Trả 404 thay vì 403 để không xác nhận là đơn có tồn tại. Lọc theo chủ đơn ngay trong câu truy vấn.",
    async run({ expect, product, placed, read, cancel, stock }) { const s = await product(5), o = await placed("c1", [{ sku: s, quantity: 1 }]); expect.status(404, await read("c2", o.id), "c2 xem đơn của c1"); expect.status(404, await cancel("c2", o.id), "c2 hủy đơn của c1"); expect.equal(4, await stock(s), "tồn kho"); expect.equal("pending", (await read("c1", o.id)).json.status, "đơn của c1"); } },
  { group: SEC, name: "API quản trị từ chối khóa sai", why: "Khách hàng có token hợp lệ cũng không được tạo sản phẩm.",
    async run({ call, expect, as, uid }) { const json = { sku: uid("SKU"), name: "x", price: 1, stock: 1 }; expect.status(401, await call("POST", "/admin/products", { json }), "Không có khóa"); expect.status([401, 403], await call("POST", "/admin/products", { json, headers: { ...await as("c1"), "x-admin-key": "sai" } }), "Khóa sai"); expect.status(404, await call("GET", `/products/${json.sku}`), "Sản phẩm không được tạo"); } },
  { group: SEC, name: "Lỗi trả problem+json và không lộ bên trong", why: "Stack trace cho người lạ biết tên bảng, thư viện và đường dẫn. JSON hỏng là lỗi của client, phải ra 400.",
    async run({ call, expect, as }) { const bad = expect.status(400, await call("POST", "/orders", { raw: '{"items": [', headers: { ...await as("c1"), "idempotency-key": "k" } }), "JSON hỏng"); const missing = expect.status(404, await call("GET", "/products/khong-co"), "404"); for (const r of [bad, missing]) { expect.ok(r.headers["content-type"]?.includes("problem+json"), `Content-Type cần application/problem+json, nhận được ${r.headers["content-type"] ?? "không có"}.`); expect.ok(!/\bat \w+[.\w]*\(|StackTrace|\.cs:line/.test(r.body), "Body có chứa stack trace."); } } },
];

const BEFORE = "1. Chuẩn bị rồi tắt đột ngột", AFTER = "2. Kiểm tra sau khi chạy lại";
const CRASH = [
  { group: BEFORE, name: "Đơn đã trả tiền, event chưa gửi được", why: "Trong bước này nơi nhận event luôn trả 503. Service đã thử gửi và bị từ chối, nên event phải còn nằm lại ở phía bạn và chưa được đánh dấu là đã gửi.",
    async run({ call, expect, product, placed, pay, read, sink, uid, memo }) { sink.decide = () => 503; const s = await product(5), key = uid("key"), items = [{ sku: s, quantity: 2 }], o = await placed("crash", items, key), eventId = uid("evt"); expect.status(200, await pay(o, { eventId }), "Webhook"); expect.equal("paid", (await read("crash", o.id)).json.status, "status"); await expect.until(() => sink.for(o.id).length > 0, 15_000, "Sau 15 giây service chưa thử gửi event lần nào tới http://localhost:5099/events."); memo.crash = { s, key, items, o, eventId, instance: (await call("GET", "/health/live")).json.instance }; } },
  { group: AFTER, name: "Process đã khởi động lại", why: "Bộ kiểm tra so instance trước và sau. Giống nhau nghĩa là service chưa từng tắt, hoặc instance bị ghi cứng.",
    async run({ call, expect, memo }) { expect.ok(memo.crash, "Chạy bước 1 trước."); expect.ok((await call("GET", "/health/live")).json.instance !== memo.crash.instance, "instance chưa đổi. Tắt hẳn process rồi chạy lại."); } },
  { group: AFTER, name: "Event còn nợ được gửi sau khi chạy lại", why: "Event chỉ giữ trong RAM (Channel, ConcurrentQueue, Task.Run) sẽ mất khi process chết. Phải đọc lại được từ database.",
    async run({ expect, sink, memo }) { expect.ok(memo.crash, "Chạy bước 1 trước."); const id = memo.crash.o.id; await expect.until(() => sink.for(id).some((x) => x.event.type === "OrderPaid"), 20_000, "Sau 20 giây không thấy event OrderPaid của đơn đã trả tiền."); expect.equal(1, new Set(sink.for(id).map((x) => x.event.id)).size, "số event khác nhau"); } },
  { group: AFTER, name: "Đơn, tồn kho, Idempotency-Key và eventId vẫn còn", why: "Client và cổng thanh toán không biết bạn vừa khởi động lại, họ sẽ gửi lại đúng yêu cầu cũ.",
    async run({ expect, memo, read, placed, stock, pay }) { expect.ok(memo.crash, "Chạy bước 1 trước."); const { o, key, items, s, eventId } = memo.crash; expect.equal("paid", (await read("crash", o.id)).json?.status, "status của đơn"); expect.equal(o.id, (await placed("crash", items, key)).id, "id khi gửi lại cùng key"); expect.equal(3, await stock(s), "tồn kho"); expect.status(200, await pay(o, { eventId }), "Webhook gửi lại"); expect.equal(3, await stock(s), "tồn kho sau webhook gửi lại"); } },
];

const has = (re, miss) => (s) => (re.test(s) ? true : miss);
const section = (s, re) => { const parts = s.split(/^##\s+/m).slice(1); return parts.find((p) => re.test(p.split("\n")[0])) ?? ""; };
const words = (s) => s.replace(/<!--[\s\S]*?-->/g, "").split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).length;

export default {
  capstone: {
    id: "capstone",
    title: "Service đặt hàng cho đợt flash sale",
    goal: "Tự thiết kế, viết, chứng minh và vận hành một service đặt hàng không bán vượt tồn, không trừ tiền hai lần và không mất event, kể cả khi process bị tắt giữa chừng.",
    minutes: 1500,
    master: ["M1", "M2", "M3", "M4", "M5"],
    brief: [
      "Một sàn bán hàng mở flash sale lúc 20:00. Bạn nhận phần service đặt hàng, làm từ thư mục trống bằng .NET 10. Không có code mẫu và không có hướng dẫn từng bước.",
      "Thứ tự làm:",
      "- Phần 1: ước lượng và chọn hướng trước khi viết code.",
      "- Phần 2 và 3: viết service, để app gọi HTTP vào và kiểm tra như một đồng đội khó tính.",
      "- Phần 4 tới 6: đóng gói, xử lý một sự cố và review pull request trên chính loại service này.",
      "- Phần 7: viết lại quyết định của bạn để người sau hiểu vì sao.",
      "Dùng database nào cũng được. SQLite đủ để qua mọi kiểm tra và không phải cài gì. Muốn sát thực tế hơn thì dùng PostgreSQL hoặc SQL Server, ở đó transaction chạy song song thật nên dễ lộ lỗi hơn.",
    ],
    intro: [
      { h: "Làm trong bao lâu", p: ["Khoảng 20 tới 30 giờ, chia nhiều buổi. Đây là ước lượng của người soạn, chưa đo trên người học thật. Mỗi phần được lưu riêng nên dừng lúc nào cũng được."] },
      { h: "Khi bí", p: ["Đọc tên tiêu chí trượt và dòng giải thích ngay dưới nó, rồi quay lại module tương ứng. Lời giải tham khảo mở sau ba lần chạy chưa đạt, nhưng xem trước khi tự làm thì project này không còn chứng minh được gì."] },
    ],
    rubric: {
      head: ["Việc phải làm được", "Chứng minh ở", "Chưa đạt", "Đạt", "Tốt"],
      rows: [
        ["Tìm và sửa lỗi từ bằng chứng", "Phần 5", "Đoán nguyên nhân, mở bằng chứng lan man", "Chọn đúng nguyên nhân và cách chặn thiệt hại", "Đúng từ lần nộp đầu, trong hạn mức bằng chứng"],
        ["Code đúng khi đồng thời, crash, gửi lại", "Phần 2 và 3", "Còn tiêu chí đồng thời hoặc khởi động lại bị trượt", "Đạt mọi tiêu chí trong một lượt chạy", "Đạt mọi tiêu chí trên PostgreSQL hoặc SQL Server, chạy ba lượt liên tiếp"],
        ["Thiết kế có số liệu", "Phần 1 và 7", "Chọn công nghệ trước, tìm lý do sau", "Tính đúng tải và nêu được điểm hỏng", "ADR có phương án bị loại và điều kiện để xét lại"],
        ["Đưa lên production", "Phần 3 và 4", "Tắt process là mất dữ liệu, hoặc container chạy root", "Khởi động lại không mất gì, cấu hình qua mọi luật", "Tự build image và chạy thử service trong container"],
        ["Review và dẫn dắt", "Phần 6 và 7", "Bỏ sót lỗi nặng hoặc chỉ góp ý về đặt tên", "Tìm đủ lỗi nặng, xếp đúng thứ tự sửa", "Viết được nhận xét mà tác giả sửa được ngay"],
      ],
    },
    parts: [
      {
        type: "steps", title: "Ước lượng và chọn hướng", minutes: 45,
        brief: [
          "Thông tin từ phòng kinh doanh:",
          "- 120.000 người vào trang trong 5 phút đầu. Khoảng 30% bấm mua, mỗi người bấm trung bình 1,5 lần vì sốt ruột.",
          "- 60% số lần bấm rơi vào phút đầu tiên.",
          "- Có 5.000 sản phẩm, một mã hàng duy nhất chiếm 80% số lần bấm.",
          "- Mỗi đơn ghi khoảng 2 KB (đơn, dòng hàng, event, index).",
        ],
        steps: [
          { kind: "number", q: "Phút đầu tiên service nhận trung bình bao nhiêu request đặt hàng mỗi giây?", unit: "request/giây", answer: 540, tolerance: 10,
            why: "120.000 × 30% × 1,5 = 54.000 lần bấm. 60% trong phút đầu là 32.400 lần, chia 60 giây ra 540 request/giây. Đỉnh trong vài giây đầu còn cao hơn con số trung bình này.",
            traps: [{ value: 180, tolerance: 5, why: "Bạn đang chia đều 54.000 lần bấm cho 5 phút. Đề cho biết 60% dồn vào phút đầu." }, { value: 360, tolerance: 5, why: "Bạn quên hệ số bấm lại 1,5 lần. Đó cũng là lý do cần Idempotency-Key." }, { value: 1200, tolerance: 15, why: "Chỉ 30% người vào trang bấm mua." }] },
          { kind: "number", q: "Mã hàng nóng nhận bao nhiêu lần cập nhật tồn kho mỗi giây, nếu mọi request đều chạm tới dòng đó?", unit: "lần/giây", answer: 432, tolerance: 10,
            why: "540 × 80% = 432. Mọi lần cập nhật này xếp hàng trên đúng một dòng trong database.",
            traps: [{ value: 108, tolerance: 5, why: "Đó là phần của mọi mã còn lại. Mã nóng chiếm 80%." }, { value: 540, tolerance: 5, why: "Chỉ 80% số request nhắm vào mã nóng." }] },
          { kind: "number", q: "Transaction trừ kho giữ khóa dòng 5 ms. Một dòng phục vụ được tối đa bao nhiêu transaction mỗi giây?", unit: "transaction/giây", answer: 200, tolerance: 0,
            why: "1.000 ms / 5 ms = 200. Cần 432 mà chỉ phục vụ được 200, nên hàng đợi dài mãi cho tới khi hết hàng hoặc timeout. Thêm instance của service không giúp gì, vì điểm nghẽn là một dòng.",
            traps: [{ value: 5000, tolerance: 0, why: "Bạn đang nhân thay vì chia. 5 ms là thời gian giữ khóa của một transaction, và các transaction phải nối đuôi nhau." }] },
          { kind: "many", q: "Những thay đổi nào thật sự giảm áp lực lên dòng nóng đó mà không bán vượt?", options: [
            { t: "Rút ngắn transaction: không gọi HTTP hay tính toán khi đang giữ khóa", ok: true, why: "Giữ khóa 2 ms thay vì 5 ms thì trần tăng từ 200 lên 500." },
            { t: "Từ chối sớm khi đã hết hàng, bằng cờ hết hàng đọc từ cache", ok: true, why: "Hết hàng thì trạng thái không quay lại trong vài giây, nên cờ cũ một chút vẫn an toàn. Nó chặn phần lớn request sau khi bán hết." },
            { t: "Chia tồn kho của mã nóng thành nhiều dòng, mỗi request trừ một dòng", ok: true, why: "10 dòng thì có 10 hàng đợi. Đổi lại, phải xử lý trường hợp dòng này hết mà dòng khác còn." },
            { t: "Tăng số instance của service từ 3 lên 30", why: "Cả 30 instance vẫn chờ cùng một dòng, và còn thêm connection vào database." },
            { t: "Đọc tồn kho từ read replica để giảm tải cho primary", why: "Replica trễ, đọc thấy còn hàng rồi vẫn phải ghi vào primary. Điểm nghẽn là ghi, không phải đọc." },
          ], why: "Mọi cách đúng đều hoặc rút ngắn thời gian giữ khóa, hoặc giảm số người phải chờ khóa." },
          { kind: "one", q: "Với 5.000 sản phẩm và một đợt sale mỗi tuần, bạn chọn gì cho phiên bản đầu?", options: [
            { t: "Một database quan hệ, trừ kho bằng UPDATE có điều kiện, chặn sớm khi hết hàng", ok: true, why: "Ít bộ phận nhất mà vẫn đúng. Mọi mã trừ mã nóng còn rất xa giới hạn, và cờ hết hàng cắt phần lớn tải của mã nóng." },
            { t: "Trừ kho trong Redis bằng Lua, đồng bộ về database qua queue", why: "Chịu tải cao hơn, nhưng phải xử lý Redis mất dữ liệu và lệch số giữa hai nơi. Chưa có số đo nào cho thấy cần tới." },
            { t: "Event sourcing cho tồn kho với một consumer mỗi mã hàng", why: "Giải được bài tranh chấp, đổi lại là cả team phải học và vận hành một mô hình mới trước đợt sale đầu tiên." },
            { t: "Xếp mọi request vào Kafka rồi báo kết quả qua email sau", why: "Khách không biết mình mua được hay không trong lúc sale. Đây là đổi trải nghiệm sản phẩm, không phải quyết định riêng của kỹ thuật." },
          ], why: "Bắt đầu đơn giản, đo dòng nóng khi chạy thử tải, và ghi sẵn ngưỡng để chuyển sang phương án khác. Phần 7 yêu cầu bạn viết ngưỡng đó ra." },
        ],
        debrief: "Con số quan trọng nhất ở đây là 432 so với 200. Nó cho biết trước khi viết code rằng vấn đề nằm ở một dòng dữ liệu, và mọi việc tối ưu service ở chỗ khác đều không giúp được đợt sale.",
      },
      {
        type: "service", key: "capstone-main", title: "Viết service và qua bộ kiểm tra", minutes: 900,
        brief: [
          "Tạo project mới bằng `dotnet new web`, viết service theo hợp đồng API bên dưới, chạy nó rồi bấm kiểm tra.",
          "- Bộ kiểm tra chỉ gọi HTTP từ bên ngoài. Bên trong bạn tổ chức thế nào tùy bạn.",
          "- Trong lúc kiểm tra, app mở cổng 5099 để nhận event từ service của bạn.",
          "- Làm từng nhóm một. Đạt nhóm Đặt hàng rồi hãy sang Đồng thời.",
          "Tự viết test cho service của bạn trước khi chạy bộ này. Bộ kiểm tra ở đây đóng vai người nghiệm thu, không thay cho test của bạn.",
        ],
        port: 5080, sinkPort: 5099, probe: "/health/live", contract: CONTRACT, setup, checks: CHECKS, solution: reference,
        debrief: "Các tiêu chí khó nhất đều có chung một lời giải: để database quyết định ai thắng (UPDATE có điều kiện, ràng buộc unique, transaction), rồi code đọc kết quả đó. Mọi cách kiểm tra trước rồi mới ghi đều để lại một khoảng hở.",
      },
      {
        type: "service", key: "capstone-main", title: "Tắt đột ngột rồi chạy lại", minutes: 60, phases: [BEFORE, AFTER],
        brief: [
          "Process trên production chết vì đủ lý do: hết RAM, node bị thu hồi, có người bấm nhầm. Phần này kiểm tra service của bạn còn giữ được gì.",
          "- Bấm bước 1. App tạo một đơn đã trả tiền, và từ chối nhận event của đơn đó.",
          "- Tắt process thật đột ngột, đừng dùng Ctrl+C vì đó là tắt êm. Trên Windows: `Stop-Process -Name TênProject -Force`. Trên Linux hoặc macOS: `kill -9 <pid>`.",
          "- Chạy lại service, rồi bấm bước 2.",
        ],
        port: 5080, sinkPort: 5099, probe: "/health/live", contract: null, setup, checks: CRASH, solution: reference,
        debrief: "Thứ gì chỉ nằm trong RAM thì coi như có thể mất bất kỳ lúc nào. Event còn nợ, key đã xử lý và eventId đã nhận đều là dữ liệu nghiệp vụ, nên phải nằm cùng transaction với đơn hàng.",
      },
      {
        type: "text", title: "Cấu hình chạy trên Kubernetes", minutes: 60, lang: "yaml",
        brief: [
          "Service dùng PostgreSQL và đã có image `registry.example.com/shop/orders:1.4.2`. Hoàn thiện manifest để rollout không rơi request:",
          "- 3 bản sao, trong lúc rollout không bao giờ có ít hơn 3 bản sẵn sàng.",
          "- Readiness và liveness gọi đúng hai endpoint của hợp đồng API, ở cổng 8080.",
          "- `PAYMENT_SECRET` lấy từ Secret tên `orders-secrets`, khóa `payment-secret`.",
          "- Container không chạy bằng root, có request CPU, request và limit bộ nhớ.",
          "- Khi pod bị tắt, chờ 5 giây cho load balancer ngừng gửi request, và cho service tối đa 40 giây để xử lý nốt.",
        ],
        starter: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: orders
spec:
  replicas: 1
  selector:
    matchLabels: { app: orders }
  template:
    metadata:
      labels: { app: orders }
    spec:
      containers:
        - name: orders
          image: registry.example.com/shop/orders:latest
          ports:
            - containerPort: 8080
          env:
            - name: PAYMENT_SECRET
              value: "capstone-secret"
          livenessProbe:
            httpGet: { path: /health/ready, port: 8080 }
`,
        rules: [
          { name: "Image ghim phiên bản 1.4.2", why: "`latest` khiến hai pod cùng Deployment có thể chạy hai bản khác nhau, và rollback không biết quay về đâu.", test: has(/image:\s*["']?registry\.example\.com\/shop\/orders:1\.4\.2["']?\s*$/m, "Image chưa ghim thẻ 1.4.2.") },
          { name: "3 bản sao và maxUnavailable bằng 0", why: "Mặc định Kubernetes cho phép 25% pod không sẵn sàng trong lúc rollout.", test: (s) => !/^\s*replicas:\s*3\s*$/m.test(s) ? "replicas chưa phải 3." : !/maxUnavailable:\s*["']?0%?["']?\s*[,}\n]/.test(s + "\n") ? "Thiếu strategy.rollingUpdate.maxUnavailable: 0." : !/maxSurge:\s*["']?[1-9]/.test(s) ? "maxUnavailable bằng 0 thì cần maxSurge từ 1 trở lên để rollout chạy được." : true },
          { name: "Readiness gọi ready, liveness gọi live", why: "Liveness mà kiểm tra database thì database chậm vài giây sẽ làm mọi pod bị restart cùng lúc.", test: (s) => { const grab = (k) => { const i = s.search(new RegExp(`${k}:`)); return i < 0 ? null : s.slice(i, i + 220).match(/path:\s*["']?([\w/.-]+)/)?.[1]; }; return grab("readinessProbe") !== "/health/ready" ? "readinessProbe cần gọi /health/ready." : grab("livenessProbe") !== "/health/live" ? "livenessProbe cần gọi /health/live, không phụ thuộc database." : true; } },
          { name: "PAYMENT_SECRET lấy từ Secret", why: "Bí mật ghi thẳng trong manifest sẽ nằm lại trong lịch sử Git mãi mãi.", test: (s) => /capstone-secret/.test(s.replace(/#.*$/gm, "")) ? "Giá trị bí mật vẫn nằm trong file." : /name:\s*PAYMENT_SECRET[\s\S]{0,160}secretKeyRef[\s\S]{0,120}/.test(s) && /name:\s*orders-secrets/.test(s) && /key:\s*payment-secret/.test(s) ? true : "Cần valueFrom.secretKeyRef với name orders-secrets và key payment-secret." },
          { name: "Không chạy root", why: "Image .NET có sẵn user app nhưng mặc định vẫn chạy root nếu bạn không đặt gì.", test: has(/runAsNonRoot:\s*true/, "Thiếu securityContext.runAsNonRoot: true.") },
          { name: "Có request CPU, request và limit bộ nhớ", why: "Không có request thì scheduler xếp pod vào node đã đầy. Không có limit bộ nhớ thì một pod rò rỉ kéo cả node xuống.", test: (s) => { const i = s.search(/resources:/); if (i < 0) return "Thiếu resources."; const b = s.slice(i, i + 300), q = b.match(/requests:([\s\S]*?)(?=limits:|$)/)?.[1] ?? "", l = b.match(/limits:([\s\S]*?)(?=requests:|$)/)?.[1] ?? ""; return !/cpu:/.test(q) ? "Thiếu requests.cpu." : !/memory:/.test(q) ? "Thiếu requests.memory." : !/memory:/.test(l) ? "Thiếu limits.memory." : true; } },
          { name: "Tắt êm: chờ 5 giây rồi có 40 giây xử lý nốt", why: "Pod nhận SIGTERM cùng lúc với việc bị gỡ khỏi load balancer, nên vài giây đầu vẫn có request mới tới. Thời gian ân hạn tính luôn cả thời gian chờ này.", test: (s) => { const g = Number(s.match(/terminationGracePeriodSeconds:\s*(\d+)/)?.[1]); return !/preStop:/.test(s) || !/(seconds:\s*5\b|sleep["',\s]+5\b)/.test(s) ? "Thiếu lifecycle.preStop chờ 5 giây." : !(g >= 45) ? `terminationGracePeriodSeconds cần từ 45 (5 giây chờ cộng 40 giây xử lý), đang là ${Number.isFinite(g) ? g : "mặc định 30"}.` : true; } },
        ],
        hints: [],
        solution: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: orders
spec:
  replicas: 3
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxUnavailable: 0
      maxSurge: 1
  selector:
    matchLabels: { app: orders }
  template:
    metadata:
      labels: { app: orders }
    spec:
      terminationGracePeriodSeconds: 45
      securityContext:
        runAsNonRoot: true
      containers:
        - name: orders
          image: registry.example.com/shop/orders:1.4.2
          ports:
            - containerPort: 8080
          env:
            - name: PAYMENT_SECRET
              valueFrom:
                secretKeyRef:
                  name: orders-secrets
                  key: payment-secret
          readinessProbe:
            httpGet: { path: /health/ready, port: 8080 }
            periodSeconds: 5
          livenessProbe:
            httpGet: { path: /health/live, port: 8080 }
            periodSeconds: 10
          resources:
            requests: { cpu: 250m, memory: 256Mi }
            limits: { memory: 512Mi }
          lifecycle:
            preStop:
              sleep:
                seconds: 5
`,
        debrief: "Rollout không rơi request cần ba thứ khớp nhau: chỉ nhận traffic khi ready, chờ load balancer cập nhật trước khi tắt, và đủ thời gian xử lý nốt request đang chạy. Nhớ đặt `HostOptions.ShutdownTimeout` trong .NET thành 40 giây, vì mặc định là 30. `preStop.sleep` bật mặc định từ Kubernetes 1.30; bản cũ hơn dùng lệnh sleep nếu image có shell.",
      },
      {
        type: "steps", title: "20:03, đơn hàng bị kẹt", minutes: 40, budget: 4,
        brief: [
          "Đợt sale thứ hai. 20:03, tỉ lệ lỗi của `POST /orders` tăng từ 0,1% lên 34%. Bạn là người trực.",
          "Service này do một đội khác viết theo cùng hợp đồng API, chạy trên PostgreSQL. Bản hiện tại được deploy lúc 14:00 cùng ngày.",
        ],
        evidence: [
          { id: "metrics", title: "Biểu đồ của service từ 19:55 tới 20:05", body: "Giờ      req/s   lỗi    p50      p95       CPU   db connection đang dùng (tối đa 100 mỗi pod)\n19:55      40   0,1%    12 ms    45 ms     9%      4\n20:00     510   0,2%    30 ms   210 ms    38%     61\n20:02     530     9%   2,1 s    30,0 s    31%    100\n20:04     525    34%   8,4 s    30,0 s    29%    100" },
          { id: "logs", title: "Lỗi nhiều nhất trong log, 20:02 tới 20:05", body: "9.412 lần  Npgsql.NpgsqlException: The connection pool has been exhausted, either raise 'Max Pool Size' (currently 100) or 'Timeout' (currently 15 seconds)\n  318 lần  System.TimeoutException: The operation has timed out. (FraudClient.CheckAsync)\n   41 lần  System.OperationCanceledException", key: true },
          { id: "pg", title: "pg_stat_activity lúc 20:04", body: "state                          wait_event_type / wait_event     số phiên   lâu nhất\nidle in transaction            Client / ClientRead                  271      9,8 s\nactive                         Lock / tuple, transactionid           24      9,1 s\nactive                         (đang chạy)                            3      0,01 s\nTổng 298 trên max_connections = 500", key: true },
          { id: "diff", title: "Thay đổi trong bản deploy lúc 14:00", body: "PR #482: Kiểm tra gian lận trước khi nhận đơn\n  OrderService.cs\n    await using var tx = await db.Database.BeginTransactionAsync(ct);\n    await ReserveStock(order, ct);\n  + var risk = await fraud.CheckAsync(order, ct);   // HTTP, timeout 10 giây\n  + if (risk.IsHigh) return Results.Problem(statusCode: 409);\n    db.Orders.Add(order);\n    await db.SaveChangesAsync(ct);\n    await tx.CommitAsync(ct);\n  appsettings.json\n  + \"Features\": { \"FraudCheck\": true }", key: true },
          { id: "fraud", title: "Trạng thái dịch vụ chống gian lận", body: "20:00  p50 180 ms   p95 900 ms\n20:02  p50 4,2 s    p95 > 10 s\nGhi chú của đội vận hành: giới hạn 100 request/giây mỗi khách hàng API, vượt thì xếp hàng." },
          { id: "gc", title: "Bộ nhớ và GC", body: "Heap 310 MB, ổn định. dotnet.gc.pause.time dưới 1% thời gian chạy. Thread pool queue 0 tới 3." },
          { id: "infra", title: "Hạ tầng và database server", body: "Node khỏe, không pod nào restart. PostgreSQL: CPU 22%, IOPS 15% giới hạn, replication lag 40 ms." },
        ],
        steps: [
          { kind: "one", q: "Nguyên nhân gốc là gì?", options: [
            { t: "Gọi HTTP chống gian lận khi đang mở transaction giữ khóa dòng tồn kho", ok: true, why: "271 phiên idle in transaction là phiên mở transaction rồi ngồi chờ thứ khác. Diff cho biết thứ đó là lời gọi HTTP." },
            { t: "Connection pool đặt quá nhỏ so với lượng request của đợt sale", why: "Pool cạn là hậu quả. Mỗi connection bị giữ nhiều giây thì pool lớn hơn cũng cạn, chỉ chậm hơn một chút." },
            { t: "PostgreSQL quá tải vì đợt sale đông hơn dự kiến", why: "CPU database 22%, chỉ 3 phiên đang thật sự chạy. Database đang rảnh." },
            { t: "Thread pool của .NET cạn vì có code chặn thread", why: "Hàng đợi thread pool 0 tới 3. Lời gọi HTTP là bất đồng bộ nên không giữ thread, nó giữ connection và khóa." },
          ] },
          { kind: "one", q: "Việc đầu tiên bạn làm lúc 20:05 là gì?", options: [
            { t: "Tắt cờ FraudCheck, theo dõi idle in transaction và tỉ lệ lỗi", ok: true, why: "Nhanh nhất và không cần deploy. Đổi lại là tạm nhận đơn chưa kiểm tra gian lận, nên phải báo đội liên quan và kiểm lại các đơn đó sau." },
            { t: "Tăng Max Pool Size lên 300 rồi khởi động lại các pod", why: "3 pod × 300 vượt max_connections 500, và khởi động lại giữa đợt sale làm rơi thêm request." },
            { t: "Tăng số pod từ 3 lên 10 để chia tải", why: "Thêm pod là thêm phiên chờ cùng một dòng, và dịch vụ chống gian lận càng quá tải." },
            { t: "Chuyển lời gọi ra ngoài transaction rồi deploy bản sửa", why: "Đó là cách sửa đúng về lâu dài, nhưng viết, test và deploy mất nhiều phút trong khi có sẵn một công tắc." },
          ] },
          { kind: "one", q: "Cách sửa lâu dài nào hợp lý?", options: [
            { t: "Kiểm tra gian lận trước khi mở transaction, có timeout ngắn và quy tắc khi dịch vụ không trả lời", ok: true, why: "Khóa chỉ được giữ trong lúc ghi database. Quy tắc khi không có câu trả lời (cho qua rồi soát sau, hay từ chối) phải do nghiệp vụ chọn từ trước." },
            { t: "Giữ nguyên vị trí lời gọi nhưng giảm timeout từ 10 giây xuống 1 giây", why: "Nhẹ hơn nhưng mỗi khóa vẫn bị giữ tới 1 giây. Một dòng nóng chỉ còn phục vụ được chừng 1 đơn mỗi giây khi dịch vụ kia chậm." },
            { t: "Bỏ transaction để không còn khóa nào bị giữ lâu", why: "Đơn lỗi giữa chừng sẽ mất hàng trong kho mà không có đơn. Bạn đổi lỗi chậm lấy lỗi sai dữ liệu." },
            { t: "Bật retry cho lời gọi chống gian lận để tăng tỉ lệ thành công", why: "Dịch vụ kia đang xếp hàng vì quá giới hạn. Gọi lại làm hàng dài thêm và khóa bị giữ lâu hơn." },
          ] },
          { kind: "many", q: "Những gì nên có để lần sau phát hiện sớm hơn hoặc không xảy ra nữa?", options: [
            { t: "Cảnh báo khi số phiên idle in transaction hoặc thời gian transaction vượt ngưỡng", ok: true, why: "Tín hiệu này xuất hiện trước khi pool cạn." },
            { t: "Chạy thử tải với dịch vụ ngoài bị làm chậm có chủ ý", ok: true, why: "Thử tải với dịch vụ ngoài luôn nhanh sẽ không bao giờ lộ lỗi này." },
            { t: "Đặt idle_in_transaction_session_timeout trên PostgreSQL", ok: true, why: "Một chốt chặn cuối: transaction bị bỏ quên sẽ bị cắt thay vì giữ khóa mãi." },
            { t: "Yêu cầu Tech Lead duyệt mọi pull request của team", why: "PR #482 có người duyệt vẫn lọt. Thêm một chữ ký làm chậm mọi thứ mà không dạy ai nhìn ra lỗi này." },
            { t: "Cấm deploy trong ngày có sale", why: "Có thể hợp lý như một quy ước, nhưng lỗi vẫn còn nguyên và sẽ nổ ở đợt sale sau." },
          ] },
        ],
        debrief: "Log kêu về connection pool, nhưng bằng chứng quyết định nằm ở pg_stat_activity: phiên mở transaction mà không làm gì. Mỗi khi thấy tài nguyên cạn, hỏi xem ai đang giữ nó và đang chờ cái gì, trước khi nghĩ tới việc tăng giới hạn.",
      },
      {
        type: "steps", title: "Review pull request do AI viết", minutes: 40,
        brief: ["Một đồng nghiệp dùng AI viết chức năng hoàn tiền cho service của bạn và nhờ bạn duyệt. Test của PR đều xanh.", "Tìm mọi lỗi phải sửa trước khi merge, rồi xếp thứ tự xử lý."],
        code: { lang: "csharp", text: `public record RefundRequest(string OrderId, long Amount, string Reason);

app.MapPost("/refunds", async (RefundRequest req, ShopDb db, IPaymentGateway gateway, ILogger<Program> log) =>
{
    var order = await db.Orders.Include(o => o.Items).FirstOrDefaultAsync(o => o.Id == req.OrderId);
    if (order is null)
        return Results.Problem(statusCode: 404);

    if (order.Status != "paid" && order.Status != "refund_required")
        return Results.Problem("Đơn không ở trạng thái hoàn được", statusCode: 409);

    log.LogInformation("Refund {OrderId} {Amount} card {Card}", order.Id, req.Amount, order.CardNumber);

    var result = await gateway.RefundAsync(order.PaymentId, req.Amount);
    if (!result.Success)
        return Results.Problem("Cổng thanh toán từ chối", statusCode: 502);

    order.Status = "refunded";
    db.Outbox.Add(OutboxMessage.For("OrderRefunded", order.Id));
    await db.SaveChangesAsync();
    return Results.Ok(new { order.Id, order.Status });
});` },
        steps: [
          { kind: "lines", q: "Bấm vào các dòng có lỗi phải sửa trước khi merge.", maxWrong: 1,
            lines: [
              { at: "app.MapPost(\"/refunds\"", label: "Không kiểm tra quyền", why: "Endpoint không có `RequireAuthorization` hay chính sách nào. Ai gọi tới được cũng rút được tiền." },
              { at: ["var result = await gateway.RefundAsync(order.PaymentId, req.Amount);", "public record RefundRequest"], label: "Không giới hạn số tiền, không có khóa idempotency", why: "`Amount` lấy thẳng từ client, có thể lớn hơn số đã trả. Lời gọi cũng không mang idempotency key, nên bấm hai lần hoặc client gửi lại là hoàn tiền hai lần." },
              { at: "log.LogInformation(\"Refund", label: "Ghi số thẻ vào log", why: "Số thẻ nằm trong log là dữ liệu nhạy cảm đi tới mọi nơi log đi tới, và vi phạm PCI DSS. Ghi mã giao dịch là đủ." },
              { at: "if (order.Status != \"paid\"", label: "Kiểm tra trạng thái không chặn được hai request cùng lúc", why: "Hai request cùng đọc thấy paid rồi cùng gọi cổng thanh toán. Cần đổi trạng thái sang refunding bằng UPDATE có điều kiện trước khi gọi ra ngoài." },
            ],
            decoys: [
              { at: "db.Outbox.Add(OutboxMessage.For", why: "Đoạn này đúng: event nằm cùng `SaveChanges` với trạng thái đơn." },
              { at: "return Results.Problem(statusCode: 404);", why: "Trả 404 khi không thấy đơn là đúng." },
              { at: "Include(o => o.Items)", why: "Lấy thừa dữ liệu, đáng góp ý nhưng không phải lý do chặn merge." },
              { at: "return Results.Problem(\"Cổng thanh toán từ chối\"", why: "502 là lựa chọn hợp lý khi bên thứ ba từ chối. Có thể bàn thêm nhưng không phải lỗi." },
            ],
            why: "Bốn lỗi đều liên quan tới tiền hoặc dữ liệu nhạy cảm, và không lỗi nào bị test của PR bắt được vì test chỉ chạy đường đi đẹp." },
          { kind: "one", q: "Process chết ngay sau khi RefundAsync thành công, trước SaveChangesAsync. Chuyện gì xảy ra?", options: [
            { t: "Tiền đã hoàn nhưng đơn vẫn là paid, lần gọi sau sẽ hoàn thêm lần nữa", ok: true, why: "Vì vậy phải lưu ý định hoàn tiền trước khi gọi, gọi kèm idempotency key cố định, và có tiến trình đối soát các đơn kẹt ở refunding." },
            { t: "Transaction của database tự rollback luôn việc hoàn tiền", why: "Database không với tới được cổng thanh toán. Tiền đã đi rồi." },
            { t: "Không sao, vì outbox sẽ gửi lại event sau khi khởi động", why: "Dòng outbox cũng nằm trong `SaveChanges` chưa kịp chạy, nên không có gì để gửi." },
            { t: "Cổng thanh toán tự nhận ra và hủy giao dịch hoàn tiền", why: "Cổng thanh toán không biết process của bạn đã chết." },
          ] },
          { kind: "order", q: "Xếp thứ tự xử lý, từ việc phải làm trước.", items: [
            { t: "Chặn merge và nói rõ endpoint này cho người lạ rút tiền", why: "Chưa merge thì chưa có thiệt hại, nên việc đầu tiên là giữ nguyên như vậy." },
            { t: "Thêm phân quyền và giới hạn số tiền theo số đã thu", why: "Ai cũng rút được tiền là lỗi nặng nhất, và sửa nhanh nhất." },
            { t: "Đổi sang refunding bằng UPDATE có điều kiện, gọi cổng thanh toán với idempotency key", why: "Lỗi này cần thiết kế lại luồng nên tốn thời gian hơn, nhưng vẫn phải xong trước khi merge." },
            { t: "Viết test cho hai request cùng lúc và cho lần crash giữa chừng", why: "Test cần luồng mới để kiểm tra, nên đứng sau bước thiết kế lại." },
            { t: "Gợi ý bỏ Include thừa trong lần dọn code sau", why: "Chỉ ảnh hưởng hiệu năng rất nhỏ, không đáng trộn vào PR đang sửa lỗi tiền bạc." },
          ], why: "Xếp theo thiệt hại nếu lọt ra ngoài, rồi tới thứ tự phụ thuộc giữa các việc." },
        ],
        debrief: "Code AI viết thường đúng cú pháp, đủ tên gọi hay và qua đường đi đẹp. Chỗ cần soi là những câu hỏi mà đề bài không nhắc: ai được gọi, gọi hai lần thì sao, chết ở giữa thì sao, và thứ gì đang chảy vào log.",
      },
      {
        type: "write", title: "Viết ADR cho cách giữ tồn kho", minutes: 60,
        brief: ["Viết một ADR khoảng một trang cho quyết định quan trọng nhất trong service của bạn: cách trừ tồn kho khi nhiều người mua cùng lúc.", "Người đọc là một senior sẽ nhận service này sau sáu tháng. Họ cần biết vì sao bạn chọn như vậy và khi nào nên đổi.", "Dùng số liệu từ phần 1, và kết quả đo trên service của chính bạn nếu có."],
        template: "# ADR 001: Cách trừ tồn kho\n\n## Bối cảnh\n\n\n## Phương án đã xét\n\n\n## Quyết định\n\n\n## Hệ quả\n\n\n## Khi nào xét lại\n\n",
        rules: [
          { name: "Bối cảnh có ít nhất hai con số về tải", why: "Không có số thì người đọc sau này không biết quyết định còn đúng với tải của họ hay không.", test: (s) => (section(s, /bối cảnh/i).match(/\d[\d.,]*/g)?.length >= 2 ? true : "Phần Bối cảnh chưa có đủ hai con số.") },
          { name: "Xét từ ba phương án", why: "Một phương án duy nhất thì không phải quyết định.", test: (s) => { const b = section(s, /phương án/i), n = (b.match(/^\s*([-*]|\d+[.)]|###)\s+\S/gm) ?? []).length; return n >= 3 ? true : `Mới thấy ${n} phương án. Viết mỗi phương án thành một gạch đầu dòng hoặc một mục ###.`; } },
          { name: "Quyết định nói rõ chọn gì", why: "Người đọc phải tìm thấy lựa chọn trong vài giây.", test: (s) => (words(section(s, /quyết định/i)) >= 30 ? true : "Phần Quyết định cần ít nhất 30 từ, gồm lựa chọn và lý do.") },
          { name: "Hệ quả có cả mặt bất lợi", why: "Quyết định nào cũng có giá. Không viết ra thì người sau tưởng bạn không thấy.", test: (s) => { const b = section(s, /hệ quả/i); return words(b) < 30 ? "Phần Hệ quả cần ít nhất 30 từ." : /nhược|đổi lại|bất lợi|rủi ro|hạn chế|đánh đổi|giới hạn|chấp nhận/i.test(b) ? true : "Chưa thấy điều bất lợi nào được nêu (nhược điểm, rủi ro, đánh đổi…)."; } },
          { name: "Điều kiện xét lại đo được", why: "“Khi tải tăng” không giúp ai quyết định. Một ngưỡng cụ thể thì đặt cảnh báo được.", test: (s) => (/\d/.test(section(s, /xét lại/i)) ? true : "Phần Khi nào xét lại cần một ngưỡng bằng số.") },
        ],
        rubric: [
          { name: "Lập luận từ số liệu tới lựa chọn", levels: [{ score: 0, text: "Số liệu và quyết định không liên quan với nhau." }, { score: 1, text: "Có nhắc số liệu khi nêu lý do." }, { score: 2, text: "Người đọc tính lại được và ra cùng kết luận, ví dụ từ thời gian giữ khóa suy ra số đơn mỗi giây." }] },
          { name: "Công bằng với phương án bị loại", levels: [{ score: 0, text: "Phương án bị loại chỉ có nhược điểm." }, { score: 1, text: "Mỗi phương án có cả ưu và nhược điểm." }, { score: 2, text: "Nói rõ trong hoàn cảnh nào phương án bị loại sẽ là lựa chọn đúng." }] },
          { name: "Nói thật về cái giá", levels: [{ score: 0, text: "Không nêu, hoặc nêu chung chung như “phức tạp hơn”." }, { score: 1, text: "Nêu được điều cụ thể sẽ tệ đi." }, { score: 2, text: "Nêu được ai chịu cái giá đó, khi nào, và cách nhận ra." }] },
          { name: "Người mới dùng được", levels: [{ score: 0, text: "Phải hỏi tác giả mới hiểu." }, { score: 1, text: "Đọc hiểu được lựa chọn và lý do." }, { score: 2, text: "Biết ngay cần xem số đo nào, ngưỡng bao nhiêu và bước tiếp theo là gì." }] },
        ],
        model: `# ADR 001: Cách trừ tồn kho

## Bối cảnh

Đợt flash sale có trung bình 540 request đặt hàng mỗi giây trong phút đầu, 80% nhắm vào một mã hàng (khoảng 432 request/giây). Bán vượt tồn là lỗi nặng nhất: đợt trước team đã phải gọi điện xin lỗi khách. Service chạy 3 bản sao trên một PostgreSQL. Team có 4 người, chưa ai vận hành Redis ở vai trò lưu dữ liệu gốc.

## Phương án đã xét

- UPDATE có điều kiện (stock = stock - n khi stock >= n) trong transaction đặt hàng. Đơn giản, luôn đúng, nhưng mọi đơn của một mã xếp hàng trên một dòng.
- Trừ trong Redis bằng Lua rồi đồng bộ về database. Chịu tải cao hơn nhiều, nhưng có hai nơi giữ số tồn và phải đối soát khi Redis mất dữ liệu. Đúng khi một mã cần vài nghìn đơn mỗi giây.
- Chia tồn kho của mã nóng thành 10 dòng. Tăng trần gần 10 lần mà vẫn chỉ dùng PostgreSQL, đổi lại phải gộp số khi hiển thị và thử dòng khác khi một dòng hết.

## Quyết định

Dùng UPDATE có điều kiện. Transaction của chúng tôi đo được giữ khóa khoảng 3 ms, tức chừng 330 đơn mỗi giây cho một mã. Vẫn thấp hơn 432, nên thêm cờ hết hàng trong cache: 500 sản phẩm của mã nóng bán hết sau khoảng 2 giây, sau đó request bị từ chối trước khi chạm database.

## Hệ quả

Trong khoảng 2 giây đầu, khách mua mã nóng chờ lâu hơn, p95 khi thử tải là 900 ms. Chúng tôi chấp nhận đánh đổi này để chỉ có một nơi giữ số tồn. Rủi ro lớn nhất là ai đó thêm lời gọi chậm vào trong transaction: giữ khóa 100 ms là trần tụt xuống 10 đơn mỗi giây. Vì vậy có test đo thời gian transaction, và cảnh báo khi p95 thời gian giữ khóa vượt 10 ms.

## Khi nào xét lại

Khi một mã có hơn 2.000 sản phẩm trong một đợt sale, hoặc p95 của POST /orders vượt 2 giây trong hai đợt liên tiếp. Bước tiếp theo khi đó là chia dòng tồn kho, trước khi nghĩ tới Redis.
`,
        debrief: "Một ADR tốt làm người sau tự tin thay đổi quyết định của bạn, vì họ biết nó dựa trên điều kiện nào và điều kiện đó đã khác đi ra sao.",
      },
    ],
  },
};
