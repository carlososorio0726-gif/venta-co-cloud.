const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = Number(process.env.PORT || 8090);
const HOST = process.env.HOST || "0.0.0.0";
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, "public");
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, "data");
const DB_FILE = process.env.DB_FILE ? path.resolve(process.env.DB_FILE) : path.join(DATA_DIR, "ventapro-cloud.json");
const SESSION_TTL = Number(process.env.SESSION_TTL_HOURS || 10) * 60 * 60 * 1000;
const OWNER_EMAIL = process.env.OWNER_EMAIL || "carlos.osorio0726@gmail.com";
const OWNER_PASSWORD = process.env.OWNER_PASSWORD || "admin123";
const OWNER_NAME = process.env.OWNER_NAME || "Carlos Osorio";

const securityHeaders = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

function now() {
  return new Date().toISOString();
}

function addMonthsIso(value = new Date(), months = 1) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) date.setTime(Date.now());
  date.setMonth(date.getMonth() + months);
  return date.toISOString().slice(0, 10);
}

function billingInfo(company) {
  const due = company.nextPaymentDue || "";
  if (company.status === "suspended") return { label: "Suspendido", className: "suspended", daysUntilDue: null };
  if (!due) return { label: "Sin fecha de pago", className: "warning", daysUntilDue: null };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dueDate = new Date(`${due}T00:00:00`);
  const daysUntilDue = Math.ceil((dueDate.getTime() - today.getTime()) / 86400000);
  if (daysUntilDue < 0) return { label: "Vencido", className: "overdue", daysUntilDue };
  if (daysUntilDue <= 5) return { label: "Por vencer", className: "warning", daysUntilDue };
  return { label: "Al dia", className: "paid", daysUntilDue };
}

function id(prefix) {
  return `${prefix}-${crypto.randomBytes(8).toString("hex")}`;
}

function seedDb() {
  const companyId = "company-demo";
  return {
    owner: {
      email: OWNER_EMAIL,
      password: OWNER_PASSWORD,
      name: OWNER_NAME,
    },
    sessions: {},
    companies: [
      {
        id: companyId,
        name: "Empresa Demo",
        nit: "900000000",
        phone: "300 000 0000",
        address: "Direccion del negocio",
        email: "cliente@empresa.com",
        logoData: "",
        status: "active",
        plan: "Demo",
        planPrice: 0,
        nextPaymentDue: addMonthsIso(),
        lastPaymentAt: now(),
        createdAt: now(),
        users: [
          { id: "user-admin-demo", name: "Administrador", email: "admin@demo.com", password: "admin123", role: "admin", active: true },
          { id: "user-seller-demo", name: "Usuario Ventas", email: "usuario@demo.com", password: "usuario123", role: "seller", active: true },
        ],
        customers: [
          { id: "customer-demo", name: "Cliente Demo", document: "1000000000", phone: "3100000000", email: "cliente@correo.com", address: "Ciudad" },
        ],
        products: [
          { id: "product-1", name: "Producto Demo", category: "General", provider: "Proveedor Demo", warranty: "6 meses", price: 85000, cost: 55000, stock: 12, minStock: 3 },
          { id: "product-2", name: "Servicio Tecnico", category: "Servicios", provider: "Interno", warranty: "30 dias", price: 60000, cost: 20000, stock: 99, minStock: 1 },
        ],
        sales: [],
      },
    ],
  };
}

function ensureDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, JSON.stringify(seedDb(), null, 2));
}

function readDb() {
  ensureDb();
  return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
}

function writeDb(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function sendJson(res, status, data) {
  res.writeHead(status, { ...securityHeaders, "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 3_000_000) {
        reject(new Error("Solicitud demasiado grande"));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error("JSON invalido"));
      }
    });
  });
}

function getToken(req) {
  const header = req.headers.authorization || "";
  return header.startsWith("Bearer ") ? header.slice(7) : "";
}

function auth(req, db) {
  const token = getToken(req);
  const session = token ? db.sessions[token] : null;
  if (!session || new Date(session.expiresAt).getTime() < Date.now()) return null;
  const company = session.companyId ? db.companies.find((item) => item.id === session.companyId) : null;
  return { token, session, company };
}

function publicCompany(company) {
  return {
    id: company.id,
    name: company.name,
    nit: company.nit,
    phone: company.phone,
    address: company.address,
    email: company.email,
    logoData: company.logoData || "",
    status: company.status,
    plan: company.plan,
    planPrice: Number(company.planPrice || 0),
    nextPaymentDue: company.nextPaymentDue || "",
    lastPaymentAt: company.lastPaymentAt || "",
    billing: billingInfo(company),
    createdAt: company.createdAt,
    users: company.users.map((user) => ({ id: user.id, name: user.name, email: user.email, role: user.role, active: user.active })),
  };
}

function saleTotal(sale) {
  return sale.items.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0) + Number(sale.tax || 0);
}

function saleCost(sale) {
  return sale.items.reduce((sum, item) => sum + Number(item.cost || 0) * Number(item.quantity), 0);
}

function requireAuth(req, res, db) {
  const ctx = auth(req, db);
  if (!ctx) {
    sendJson(res, 401, { error: "Sesion vencida o no iniciada" });
    return null;
  }
  return ctx;
}

function requireCompany(ctx, res) {
  if (!ctx.company) {
    sendJson(res, 403, { error: "Esta accion requiere empresa" });
    return false;
  }
  if (ctx.company.status !== "active") {
    sendJson(res, 403, { error: "Empresa suspendida. Contacta soporte." });
    return false;
  }
  return true;
}

function handleStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  let filePath = path.join(PUBLIC_DIR, url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname));
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end("Acceso denegado");
    return;
  }
  if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) filePath = path.join(PUBLIC_DIR, "index.html");
  const ext = path.extname(filePath);
  res.writeHead(200, { ...securityHeaders, "Content-Type": mimeTypes[ext] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
}

async function handleApi(req, res) {
  const db = readDb();
  const url = new URL(req.url, `http://${req.headers.host}`);
  const method = req.method;

  try {
    if (method === "GET" && url.pathname === "/api/health") {
      return sendJson(res, 200, {
        ok: true,
        service: "Venta CO Cloud",
        time: now(),
        storage: DB_FILE,
      });
    }

    if (method === "POST" && url.pathname === "/api/login") {
      const body = await parseBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      let session = null;

      if (email === db.owner.email.toLowerCase() && password === db.owner.password) {
        session = { role: "owner", userName: db.owner.name, email, companyId: null };
      } else {
        for (const company of db.companies) {
          const user = company.users.find((entry) => entry.email.toLowerCase() === email && entry.password === password && entry.active);
          if (user) {
            session = { role: user.role, userName: user.name, email, companyId: company.id };
            break;
          }
        }
      }

      if (!session) return sendJson(res, 401, { error: "Usuario o clave incorrectos" });
      const token = id("session");
      db.sessions[token] = { ...session, expiresAt: new Date(Date.now() + SESSION_TTL).toISOString() };
      writeDb(db);
      return sendJson(res, 200, { token, session: db.sessions[token] });
    }

    if (method === "POST" && url.pathname === "/api/logout") {
      const token = getToken(req);
      if (token) delete db.sessions[token];
      writeDb(db);
      return sendJson(res, 200, { ok: true });
    }

    const ctx = requireAuth(req, res, db);
    if (!ctx) return;

    if (method === "GET" && url.pathname === "/api/me") {
      return sendJson(res, 200, { session: ctx.session, company: ctx.company ? publicCompany(ctx.company) : null });
    }

    if (ctx.session.role === "owner" && method === "GET" && url.pathname === "/api/owner/companies") {
      return sendJson(res, 200, { companies: db.companies.map(publicCompany) });
    }

    if (ctx.session.role === "owner" && method === "POST" && url.pathname === "/api/owner/companies") {
      const body = await parseBody(req);
      const company = {
        id: id("company"),
        name: String(body.name || "Nueva empresa").trim(),
        nit: String(body.nit || "").trim(),
        phone: String(body.phone || "").trim(),
        address: String(body.address || "").trim(),
        email: String(body.email || "").trim(),
        logoData: String(body.logoData || "").trim(),
        status: "active",
        plan: String(body.plan || "Mensual").trim(),
        planPrice: Number(body.planPrice || 0),
        nextPaymentDue: String(body.nextPaymentDue || addMonthsIso()).trim(),
        lastPaymentAt: "",
        createdAt: now(),
        users: [{ id: id("user"), name: "Administrador", email: String(body.adminEmail || "").trim(), password: String(body.adminPassword || "admin123"), role: "admin", active: true }],
        customers: [],
        products: [],
        sales: [],
      };
      db.companies.push(company);
      writeDb(db);
      return sendJson(res, 201, { company: publicCompany(company) });
    }

    if (ctx.session.role === "owner" && method === "PATCH" && url.pathname.startsWith("/api/owner/companies/")) {
      const company = db.companies.find((item) => item.id === url.pathname.split("/").pop());
      if (!company) return sendJson(res, 404, { error: "Empresa no encontrada" });
      const body = await parseBody(req);
      if (body.name) company.name = String(body.name).trim();
      if (body.nit != null) company.nit = String(body.nit || "").trim();
      if (body.phone != null) company.phone = String(body.phone || "").trim();
      if (body.address != null) company.address = String(body.address || "").trim();
      if (body.email != null) company.email = String(body.email || "").trim();
      if (body.logoData != null) company.logoData = String(body.logoData || "").trim();
      if (body.status) company.status = body.status === "suspended" ? "suspended" : "active";
      if (body.plan) company.plan = String(body.plan);
      if (body.planPrice != null) company.planPrice = Number(body.planPrice || 0);
      if (body.nextPaymentDue != null) company.nextPaymentDue = String(body.nextPaymentDue || "");
      if (body.action === "markPaid") {
        const base = company.nextPaymentDue && new Date(`${company.nextPaymentDue}T00:00:00`).getTime() > Date.now()
          ? `${company.nextPaymentDue}T00:00:00`
          : new Date();
        company.lastPaymentAt = now();
        company.nextPaymentDue = addMonthsIso(base, 1);
        company.status = "active";
      }
      writeDb(db);
      return sendJson(res, 200, { company: publicCompany(company) });
    }

    if (ctx.session.role === "owner" && method === "DELETE" && url.pathname.startsWith("/api/owner/companies/")) {
      const companyId = url.pathname.split("/").pop();
      const company = db.companies.find((item) => item.id === companyId);
      if (!company) return sendJson(res, 404, { error: "Empresa no encontrada" });
      db.companies = db.companies.filter((item) => item.id !== companyId);
      Object.entries(db.sessions).forEach(([token, session]) => {
        if (session.companyId === companyId) delete db.sessions[token];
      });
      writeDb(db);
      return sendJson(res, 200, { ok: true, deletedCompany: publicCompany(company) });
    }

    if (!requireCompany(ctx, res)) return;

    if (method === "PATCH" && url.pathname === "/api/company") {
      if (!["owner", "admin"].includes(ctx.session.role)) return sendJson(res, 403, { error: "Solo admin modifica la empresa" });
      const body = await parseBody(req);
      if (body.logoData != null) {
        const logoData = String(body.logoData || "").trim();
        if (logoData && !/^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,/.test(logoData)) {
          return sendJson(res, 400, { error: "Logo invalido. Usa PNG, JPG, WEBP o SVG." });
        }
        ctx.company.logoData = logoData;
      }
      if (body.name) ctx.company.name = String(body.name).trim();
      if (body.nit != null) ctx.company.nit = String(body.nit || "").trim();
      if (body.phone != null) ctx.company.phone = String(body.phone || "").trim();
      if (body.address != null) ctx.company.address = String(body.address || "").trim();
      if (body.email != null) ctx.company.email = String(body.email || "").trim();
      writeDb(db);
      return sendJson(res, 200, { company: publicCompany(ctx.company) });
    }

    if (method === "GET" && url.pathname === "/api/dashboard") {
      const today = new Date().toDateString();
      const month = new Date().getMonth();
      const year = new Date().getFullYear();
      const todaySales = ctx.company.sales.filter((sale) => new Date(sale.createdAt).toDateString() === today);
      const monthSales = ctx.company.sales.filter((sale) => {
        const date = new Date(sale.createdAt);
        return date.getMonth() === month && date.getFullYear() === year;
      });
      return sendJson(res, 200, {
        company: publicCompany(ctx.company),
        totals: {
          today: todaySales.reduce((sum, sale) => sum + saleTotal(sale), 0),
          month: monthSales.reduce((sum, sale) => sum + saleTotal(sale), 0),
          profit: monthSales.reduce((sum, sale) => sum + saleTotal(sale) - saleCost(sale), 0),
          products: ctx.company.products.length,
          customers: ctx.company.customers.length,
        },
        recentSales: ctx.company.sales.slice(-8).reverse(),
        lowStock: ctx.company.products.filter((product) => Number(product.stock || 0) <= Number(product.minStock || 1)),
      });
    }

    if (method === "GET" && url.pathname === "/api/products") {
      const q = String(url.searchParams.get("q") || "").toLowerCase();
      const products = ctx.company.products.filter((product) => [product.name, product.category, product.provider].some((value) => String(value || "").toLowerCase().includes(q)));
      return sendJson(res, 200, { products });
    }

    if (method === "POST" && url.pathname === "/api/products") {
      if (!["owner", "admin"].includes(ctx.session.role)) return sendJson(res, 403, { error: "Solo admin modifica productos" });
      const body = await parseBody(req);
      const product = {
        id: body.id || id("product"),
        name: String(body.name || "").trim(),
        category: String(body.category || "").trim(),
        provider: String(body.provider || "").trim(),
        warranty: String(body.warranty || "").trim(),
        price: Number(body.price || 0),
        cost: Number(body.cost || 0),
        stock: Number(body.stock || 0),
        minStock: Number(body.minStock || 1),
      };
      const index = ctx.company.products.findIndex((item) => item.id === product.id);
      if (index >= 0) ctx.company.products[index] = product;
      else ctx.company.products.push(product);
      writeDb(db);
      return sendJson(res, 200, { product });
    }

    if (method === "DELETE" && url.pathname.startsWith("/api/products/")) {
      if (!["owner", "admin"].includes(ctx.session.role)) return sendJson(res, 403, { error: "Solo admin elimina productos" });
      const productId = url.pathname.split("/").pop();
      const product = ctx.company.products.find((item) => item.id === productId);
      if (!product) return sendJson(res, 404, { error: "Producto no encontrado" });
      ctx.company.products = ctx.company.products.filter((item) => item.id !== productId);
      writeDb(db);
      return sendJson(res, 200, { ok: true, deletedProduct: product });
    }

    if (method === "GET" && url.pathname === "/api/customers") return sendJson(res, 200, { customers: ctx.company.customers });

    if (method === "POST" && url.pathname === "/api/customers") {
      const body = await parseBody(req);
      const customer = {
        id: body.id || id("customer"),
        name: String(body.name || "").trim(),
        document: String(body.document || "").trim(),
        phone: String(body.phone || "").trim(),
        email: String(body.email || "").trim(),
        address: String(body.address || "").trim(),
      };
      const index = ctx.company.customers.findIndex((item) => item.id === customer.id);
      if (index >= 0) ctx.company.customers[index] = customer;
      else ctx.company.customers.push(customer);
      writeDb(db);
      return sendJson(res, 200, { customer });
    }

    if (method === "DELETE" && url.pathname.startsWith("/api/customers/")) {
      if (!["owner", "admin"].includes(ctx.session.role)) return sendJson(res, 403, { error: "Solo admin elimina clientes" });
      const customerId = url.pathname.split("/").pop();
      const customer = ctx.company.customers.find((item) => item.id === customerId);
      if (!customer) return sendJson(res, 404, { error: "Cliente no encontrado" });
      ctx.company.customers = ctx.company.customers.filter((item) => item.id !== customerId);
      writeDb(db);
      return sendJson(res, 200, { ok: true, deletedCustomer: customer });
    }

    if (method === "GET" && url.pathname === "/api/sales") return sendJson(res, 200, { sales: ctx.company.sales.slice().reverse() });

    if (method === "POST" && url.pathname === "/api/sales") {
      const body = await parseBody(req);
      const customer = ctx.company.customers.find((item) => item.id === body.customerId);
      if (!customer) return sendJson(res, 400, { error: "Cliente requerido" });
      const items = Array.isArray(body.items) ? body.items : [];
      if (!items.length) return sendJson(res, 400, { error: "Agrega productos" });

      const saleItems = [];
      for (const entry of items) {
        const product = ctx.company.products.find((item) => item.id === entry.productId);
        if (!product) return sendJson(res, 400, { error: "Producto no encontrado" });
        const quantity = Math.max(1, Number(entry.quantity || 1));
        if (Number(product.stock || 0) < quantity) return sendJson(res, 400, { error: `Sin stock suficiente: ${product.name}` });
        const discount = Math.max(0, Math.min(100, Number(entry.discount || 0)));
        const price = Math.round(Number(product.price || 0) * (1 - discount / 100));
        product.stock = Number(product.stock || 0) - quantity;
        saleItems.push({ productId: product.id, name: product.name, category: product.category, provider: product.provider, warranty: product.warranty, quantity, price, originalPrice: product.price, discount, cost: product.cost });
      }

      const subtotal = saleItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
      const sale = {
        id: id("sale"),
        receipt: `VCO-${String(ctx.company.sales.length + 1).padStart(6, "0")}`,
        customerId: customer.id,
        customerName: customer.name,
        customerEmail: customer.email,
        customerDocument: customer.document,
        paymentMethod: String(body.paymentMethod || "Efectivo"),
        user: ctx.session.userName,
        items: saleItems,
        subtotal,
        tax: 0,
        dian: { status: "Pendiente" },
        createdAt: now(),
      };
      ctx.company.sales.push(sale);
      writeDb(db);
      return sendJson(res, 201, { sale });
    }

    if (method === "PATCH" && url.pathname.startsWith("/api/sales/") && !url.pathname.endsWith("/dian")) {
      if (!["owner", "admin"].includes(ctx.session.role)) return sendJson(res, 403, { error: "Solo admin edita facturas" });
      const saleId = url.pathname.split("/").pop();
      const sale = ctx.company.sales.find((item) => item.id === saleId);
      if (!sale) return sendJson(res, 404, { error: "Factura no encontrada" });
      const body = await parseBody(req);
      if (body.customerId) {
        const customer = ctx.company.customers.find((item) => item.id === body.customerId);
        if (!customer) return sendJson(res, 400, { error: "Cliente no encontrado" });
        sale.customerId = customer.id;
        sale.customerName = customer.name;
        sale.customerEmail = customer.email;
        sale.customerDocument = customer.document;
      }
      if (body.paymentMethod) sale.paymentMethod = String(body.paymentMethod);
      if (body.createdAt) {
        const date = new Date(body.createdAt);
        if (!Number.isNaN(date.getTime())) sale.createdAt = date.toISOString();
      }
      writeDb(db);
      return sendJson(res, 200, { sale });
    }

    if (method === "DELETE" && url.pathname.startsWith("/api/sales/")) {
      if (!["owner", "admin"].includes(ctx.session.role)) return sendJson(res, 403, { error: "Solo admin elimina facturas" });
      const saleId = url.pathname.split("/").pop();
      const sale = ctx.company.sales.find((item) => item.id === saleId);
      if (!sale) return sendJson(res, 404, { error: "Factura no encontrada" });
      for (const item of sale.items || []) {
        const product = ctx.company.products.find((entry) => entry.id === item.productId);
        if (product) product.stock = Number(product.stock || 0) + Number(item.quantity || 0);
      }
      ctx.company.sales = ctx.company.sales.filter((item) => item.id !== saleId);
      writeDb(db);
      return sendJson(res, 200, { ok: true, deletedSale: sale });
    }

    if (method === "PATCH" && url.pathname.startsWith("/api/sales/") && url.pathname.endsWith("/dian")) {
      const saleId = url.pathname.split("/")[3];
      const sale = ctx.company.sales.find((item) => item.id === saleId);
      if (!sale) return sendJson(res, 404, { error: "Venta no encontrada" });
      const body = await parseBody(req);
      sale.dian = {
        status: "Registrada",
        mode: "Facturacion Gratuita DIAN",
        number: String(body.number || "").trim(),
        cufe: String(body.cufe || "").trim(),
        qrUrl: String(body.qrUrl || "").trim(),
        notes: String(body.notes || "").trim(),
        registeredAt: now(),
      };
      writeDb(db);
      return sendJson(res, 200, { sale });
    }

    sendJson(res, 404, { error: "Ruta no encontrada" });
  } catch (error) {
    sendJson(res, 500, { error: error.message || "Error interno" });
  }
}

const server = http.createServer((req, res) => {
  if (req.url.startsWith("/api/")) return handleApi(req, res);
  return handleStatic(req, res);
});

server.listen(PORT, HOST, () => {
  ensureDb();
  console.log(`Venta CO Cloud listo en http://localhost:${PORT}`);
});
