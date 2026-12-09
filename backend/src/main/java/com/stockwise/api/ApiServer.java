package com.stockwise.api;

import com.google.gson.*;
import com.stockwise.db.*;
import com.stockwise.model.*;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.sql.*;
import java.time.Instant;
import java.util.*;

@SuppressWarnings({"unchecked", "rawtypes"})
public class ApiServer {

    private static final ProductDAO productDAO = new ProductDAO();
    private static final SupplierDAO supplierDAO = new SupplierDAO();
    private static final PurchaseDAO purchaseDAO = new PurchaseDAO();
    private static final SalesDAO salesDAO = new SalesDAO();
    private static final Gson gson = new GsonBuilder().create();

    public static void main(String[] args) throws IOException {
        HttpServer server = HttpServer.create(new InetSocketAddress(8080), 0);

        server.createContext("/api/products", new HttpHandler() {
            public void handle(HttpExchange ex) throws IOException { handleProducts(ex); }
        });
        server.createContext("/api/suppliers", new HttpHandler() {
            public void handle(HttpExchange ex) throws IOException { handleSuppliers(ex); }
        });
        server.createContext("/api/purchases", new HttpHandler() {
            public void handle(HttpExchange ex) throws IOException { handlePurchases(ex); }
        });
        server.createContext("/api/login", new HttpHandler() { public void handle(HttpExchange ex) throws IOException { handleLogin(ex); } });
        server.createContext("/api/sales", new HttpHandler() {
            public void handle(HttpExchange ex) throws IOException { handleSales(ex); }
        });

        server.setExecutor(null);
        server.start();
        System.out.println("StockWise Java REST API Server running at http://localhost:8080/api");
    }

    private static void handleProducts(HttpExchange ex) throws IOException {
        if (handleCors(ex)) return;
        String method = ex.getRequestMethod();
        String path = ex.getRequestURI().getPath();

        try {
            if ("GET".equals(method)) {
                List list = productDAO.getAllProducts();
                List out = new ArrayList();
                for (Object obj : list) {
                    out.add(toFrontendProduct((Product) obj));
                }
                sendJson(ex, 200, gson.toJson(out));

            } else if ("POST".equals(method)) {
                if (!isAdmin(ex)) { sendText(ex, 403, "Forbidden: Admin role required"); return; }
                JsonObject body = JsonParser.parseString(readBody(ex)).getAsJsonObject();
                Product p = new Product(
                    getString(body, "name", "Unnamed Product"),
                    getString(body, "category", "Accessories"),
                    getDouble(body, "price", 0.0),
                    getInt(body, "quantity", 0),
                    getInt(body, "minStockLevel", 5)
                );
                productDAO.addProduct(p);
                Map res = toFrontendProduct(p);
                res.put("sku", getString(body, "sku", "SW-PRD-" + p.getProductId()));
                res.put("costPrice", getDouble(body, "costPrice", p.getPrice() * 0.7));
                res.put("unit", getString(body, "unit", "units"));
                sendJson(ex, 201, gson.toJson(res));

            } else if ("PUT".equals(method)) {
                int id = extractId(path);
                JsonObject body = JsonParser.parseString(readBody(ex)).getAsJsonObject();
                Product p = new Product(
                    id,
                    getString(body, "name", "Unnamed Product"),
                    getString(body, "category", "Accessories"),
                    getDouble(body, "price", 0.0),
                    getInt(body, "quantity", 0),
                    getInt(body, "minStockLevel", 5)
                );
                productDAO.updateProduct(p);
                Map res = toFrontendProduct(p);
                res.put("sku", getString(body, "sku", "SW-PRD-" + id));
                res.put("costPrice", getDouble(body, "costPrice", p.getPrice() * 0.7));
                res.put("unit", getString(body, "unit", "units"));
                sendJson(ex, 200, gson.toJson(res));

            } else if ("DELETE".equals(method)) {
                if (!isAdmin(ex)) { sendText(ex, 403, "Forbidden: Only Admin can delete products"); return; }
                int id = extractId(path);
                productDAO.deleteProduct(id);
                sendEmpty(ex, 204);
            } else {
                sendText(ex, 405, "Method Not Allowed");
            }
        } catch (Exception e) {
            sendText(ex, 400, e.getMessage() != null ? e.getMessage() : "Error");
        }
    }

    private static void handleSuppliers(HttpExchange ex) throws IOException {
        if (handleCors(ex)) return;
        String method = ex.getRequestMethod();

        try {
            if ("GET".equals(method)) {
                List list = supplierDAO.getAllSuppliers();
                List out = new ArrayList();
                for (Object obj : list) {
                    out.add(toFrontendSupplier((Supplier) obj));
                }
                sendJson(ex, 200, gson.toJson(out));

            } else if ("POST".equals(method)) {
                if (!isAdmin(ex)) { sendText(ex, 403, "Forbidden: Only Admin can add suppliers"); return; }
                JsonObject body = JsonParser.parseString(readBody(ex)).getAsJsonObject();
                String city = getString(body, "city", "");
                String contact = getString(body, "contactPerson", "");
                String address = city.isEmpty() ? contact : city + (contact.isEmpty() ? "" : " (" + contact + ")");
                Supplier s = new Supplier(
                    getString(body, "name", "Supplier"),
                    getString(body, "phone", ""),
                    address
                );
                supplierDAO.addSupplier(s);
                Map res = toFrontendSupplier(s);
                res.put("contactPerson", contact);
                res.put("email", getString(body, "email", ""));
                res.put("city", city);
                sendJson(ex, 201, gson.toJson(res));
            } else {
                sendText(ex, 405, "Method Not Allowed");
            }
        } catch (Exception e) {
            sendText(ex, 400, e.getMessage() != null ? e.getMessage() : "Error");
        }
    }

    private static void handlePurchases(HttpExchange ex) throws IOException {
        if (handleCors(ex)) return;
        String method = ex.getRequestMethod();

        try {
            if ("GET".equals(method)) {
                sendJson(ex, 200, gson.toJson(fetchPurchaseOrdersFromDb()));

            } else if ("POST".equals(method)) {
                if (!isAdmin(ex)) { sendText(ex, 403, "Forbidden: Only Admin can create purchase orders"); return; }
                JsonObject body = JsonParser.parseString(readBody(ex)).getAsJsonObject();
                int supplierId = Integer.parseInt(body.get("supplierId").getAsString());

                Supplier supplier = null;
                for (Object obj : supplierDAO.getAllSuppliers()) {
                    Supplier s = (Supplier) obj;
                    if (s.getSupplierId() == supplierId) {
                        supplier = s;
                        break;
                    }
                }
                if (supplier == null) throw new IllegalArgumentException("Supplier not found");

                List allProducts = productDAO.getAllProducts();
                Purchase purchase = new Purchase(supplier);
                List frontendItems = new ArrayList();

                JsonArray itemsArr = body.getAsJsonArray("items");
                for (JsonElement el : itemsArr) {
                    JsonObject itemObj = el.getAsJsonObject();
                    int prodId = Integer.parseInt(itemObj.get("productId").getAsString());
                    int qty = itemObj.get("quantity").getAsInt();
                    double unitCost = itemObj.get("unitCost").getAsDouble();

                    Product product = null;
                    for (Object obj : allProducts) {
                        Product p = (Product) obj;
                        if (p.getProductId() == prodId) {
                            product = p;
                            break;
                        }
                    }
                    if (product == null) throw new IllegalArgumentException("Product not found: " + prodId);

                    PurchaseItem pi = new PurchaseItem(product, qty, unitCost);
                    purchase.addItem(pi);

                    Map fItem = new LinkedHashMap();
                    fItem.put("productId", String.valueOf(prodId));
                    fItem.put("productName", product.getProductName());
                    fItem.put("sku", "SW-PRD-" + prodId);
                    fItem.put("quantity", qty);
                    fItem.put("unitCost", unitCost);
                    fItem.put("lineTotal", pi.getSubtotal());
                    frontendItems.add(fItem);
                }

                purchaseDAO.recordPurchase(purchase);

                double subtotal = purchase.getTotalAmount();
                double taxAmount = Math.round(subtotal * 0.18);
                Map poRes = new LinkedHashMap();
                poRes.put("id", String.valueOf(purchase.getPurchaseId()));
                poRes.put("poNumber", "PO-2026-" + String.format("%04d", purchase.getPurchaseId()));
                poRes.put("supplierId", String.valueOf(supplierId));
                poRes.put("supplierName", supplier.getSupplierName());
                poRes.put("items", frontendItems);
                poRes.put("subtotal", subtotal);
                poRes.put("taxAmount", taxAmount);
                poRes.put("totalAmount", subtotal + taxAmount);
                poRes.put("createdAt", Instant.now().toString());
                if (body.has("notes") && !body.get("notes").isJsonNull()) {
                    poRes.put("notes", body.get("notes").getAsString());
                }

                sendJson(ex, 201, gson.toJson(poRes));
            } else {
                sendText(ex, 405, "Method Not Allowed");
            }
        } catch (Exception e) {
            sendText(ex, 400, e.getMessage() != null ? e.getMessage() : "Error");
        }
    }

    private static void handleSales(HttpExchange ex) throws IOException {
        if (handleCors(ex)) return;
        String method = ex.getRequestMethod();

        try {
            if ("GET".equals(method)) {
                sendJson(ex, 200, gson.toJson(fetchSalesFromDb()));

            } else if ("POST".equals(method)) {
                JsonObject body = JsonParser.parseString(readBody(ex)).getAsJsonObject();
                List allProducts = productDAO.getAllProducts();

                Sale sale = new Sale();
                List frontendItems = new ArrayList();

                JsonArray itemsArr = body.getAsJsonArray("items");
                for (JsonElement el : itemsArr) {
                    JsonObject itemObj = el.getAsJsonObject();
                    int prodId = Integer.parseInt(itemObj.get("productId").getAsString());
                    int qty = itemObj.get("quantity").getAsInt();

                    Product product = null;
                    for (Object obj : allProducts) {
                        Product p = (Product) obj;
                        if (p.getProductId() == prodId) {
                            product = p;
                            break;
                        }
                    }
                    if (product == null) throw new IllegalArgumentException("Product not found: " + prodId);

                    SaleItem si = new SaleItem(product, qty);
                    sale.addItem(si);

                    Map fItem = new LinkedHashMap();
                    fItem.put("productId", String.valueOf(prodId));
                    fItem.put("productName", product.getProductName());
                    fItem.put("sku", "SW-PRD-" + prodId);
                    fItem.put("unitPrice", si.getSellingPrice());
                    fItem.put("quantity", qty);
                    fItem.put("lineTotal", si.getSubtotal());
                    frontendItems.add(fItem);
                }

                Bill bill = salesDAO.processSale(sale);

                double subtotal = sale.getTotalAmount();
                double gstAmount = Math.round(subtotal * 0.18);
                double discount = getDouble(body, "discountAmount", 0.0);
                double grandTotal = Math.max(0, subtotal + gstAmount - discount);

                Map invRes = new LinkedHashMap();
                invRes.put("id", String.valueOf(bill.getBillId()));
                invRes.put("invoiceNumber", "INV-2026-" + String.format("%04d", bill.getBillId()));
                invRes.put("customerName", getString(body, "customerName", "Walk-in Customer"));
                invRes.put("customerPhone", getString(body, "customerPhone", ""));
                invRes.put("paymentMethod", getString(body, "paymentMethod", "UPI"));
                invRes.put("items", frontendItems);
                invRes.put("subtotal", subtotal);
                invRes.put("gstAmount", gstAmount);
                invRes.put("discountAmount", discount);
                invRes.put("grandTotal", grandTotal);
                invRes.put("createdAt", Instant.now().toString());

                sendJson(ex, 201, gson.toJson(invRes));
            } else {
                sendText(ex, 405, "Method Not Allowed");
            }
        } catch (Exception e) {
            sendText(ex, 400, e.getMessage() != null ? e.getMessage() : "Error");
        }
    }

    private static Map toFrontendProduct(Product p) {
        Map m = new LinkedHashMap();
        m.put("id", String.valueOf(p.getProductId()));
        m.put("sku", "SW-PRD-" + String.format("%03d", p.getProductId()));
        m.put("name", p.getProductName());
        m.put("category", p.getCategory() == null || p.getCategory().isEmpty() ? "Accessories" : p.getCategory());
        m.put("price", p.getPrice());
        m.put("costPrice", Math.round(p.getPrice() * 0.72));
        m.put("quantity", p.getQuantity());
        m.put("minStockLevel", p.getMinimumStockLevel());
        m.put("unit", "units");
        m.put("updatedAt", Instant.now().toString());
        return m;
    }

    private static Map toFrontendSupplier(Supplier s) {
        Map m = new LinkedHashMap();
        m.put("id", String.valueOf(s.getSupplierId()));
        m.put("name", s.getSupplierName());
        m.put("contactPerson", "Account Manager");
        m.put("phone", s.getPhone() == null ? "" : s.getPhone());
        m.put("email", "orders@supplier.in");
        m.put("city", s.getAddress() == null ? "Bengaluru" : s.getAddress());
        return m;
    }

    private static List fetchPurchaseOrdersFromDb() throws SQLException {
        List list = new ArrayList();
        String sql = "SELECT p.purchase_id, p.supplier_id, s.supplier_name, p.purchase_date, p.total_amount " +
                     "FROM purchases p JOIN suppliers s ON p.supplier_id = s.supplier_id ORDER BY p.purchase_id DESC";
        try (Connection conn = DBConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                int poId = rs.getInt("purchase_id");
                double sub = rs.getDouble("total_amount");
                double tax = Math.round(sub * 0.18);
                Map po = new LinkedHashMap();
                po.put("id", String.valueOf(poId));
                po.put("poNumber", "PO-2026-" + String.format("%04d", poId));
                po.put("supplierId", String.valueOf(rs.getInt("supplier_id")));
                po.put("supplierName", rs.getString("supplier_name"));
                po.put("items", fetchPurchaseItems(conn, poId));
                po.put("subtotal", sub);
                po.put("taxAmount", tax);
                po.put("totalAmount", sub + tax);
                po.put("createdAt", rs.getTimestamp("purchase_date").toInstant().toString());
                list.add(po);
            }
        }
        return list;
    }

    private static List fetchPurchaseItems(Connection conn, int poId) throws SQLException {
        List items = new ArrayList();
        String sql = "SELECT pi.product_id, pr.product_name, pi.quantity, pi.purchase_price " +
                     "FROM purchase_items pi JOIN products pr ON pi.product_id = pr.product_id WHERE pi.purchase_id = ?";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, poId);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    int prodId = rs.getInt("product_id");
                    int qty = rs.getInt("quantity");
                    double cost = rs.getDouble("purchase_price");
                    Map m = new LinkedHashMap();
                    m.put("productId", String.valueOf(prodId));
                    m.put("productName", rs.getString("product_name"));
                    m.put("sku", "SW-PRD-" + prodId);
                    m.put("quantity", qty);
                    m.put("unitCost", cost);
                    m.put("lineTotal", qty * cost);
                    items.add(m);
                }
            }
        }
        return items;
    }

    private static List fetchSalesFromDb() throws SQLException {
        List list = new ArrayList();
        String sql = "SELECT s.sale_id, s.sale_date, s.total_amount, COALESCE(b.bill_id, s.sale_id) AS bill_id " +
                     "FROM sales s LEFT JOIN bills b ON s.sale_id = b.sale_id ORDER BY s.sale_id DESC";
        try (Connection conn = DBConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                int saleId = rs.getInt("sale_id");
                int billId = rs.getInt("bill_id");
                double sub = rs.getDouble("total_amount");
                double gst = Math.round(sub * 0.18);
                Map inv = new LinkedHashMap();
                inv.put("id", String.valueOf(billId));
                inv.put("invoiceNumber", "INV-2026-" + String.format("%04d", billId));
                inv.put("customerName", "Walk-in Customer");
                inv.put("paymentMethod", "UPI");
                inv.put("items", fetchSaleItems(conn, saleId));
                inv.put("subtotal", sub);
                inv.put("gstAmount", gst);
                inv.put("discountAmount", 0);
                inv.put("grandTotal", sub + gst);
                inv.put("createdAt", rs.getTimestamp("sale_date").toInstant().toString());
                list.add(inv);
            }
        }
        return list;
    }

    private static List fetchSaleItems(Connection conn, int saleId) throws SQLException {
        List items = new ArrayList();
        String sql = "SELECT si.product_id, pr.product_name, si.quantity, si.selling_price " +
                     "FROM sale_items si JOIN products pr ON si.product_id = pr.product_id WHERE si.sale_id = ?";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, saleId);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    int prodId = rs.getInt("product_id");
                    int qty = rs.getInt("quantity");
                    double price = rs.getDouble("selling_price");
                    Map m = new LinkedHashMap();
                    m.put("productId", String.valueOf(prodId));
                    m.put("productName", rs.getString("product_name"));
                    m.put("sku", "SW-PRD-" + prodId);
                    m.put("unitPrice", price);
                    m.put("quantity", qty);
                    m.put("lineTotal", qty * price);
                    items.add(m);
                }
            }
        }
        return items;
    }

    
    private static void handleLogin(HttpExchange ex) throws IOException {
        if (handleCors(ex)) return;
        if (!"POST".equals(ex.getRequestMethod())) { sendText(ex, 405, "Method Not Allowed"); return; }
        try {
            JsonObject body = JsonParser.parseString(readBody(ex)).getAsJsonObject();
            String u = getString(body, "username", "");
            String pw = getString(body, "password", "");
            try (Connection conn = DBConnection.getConnection();
                 PreparedStatement ps = conn.prepareStatement("SELECT user_id, username, full_name, role FROM users WHERE username=? AND password=?")) {
                ps.setString(1, u);
                ps.setString(2, pw);
                try (ResultSet rs = ps.executeQuery()) {
                    if (rs.next()) {
                        Map res = new LinkedHashMap();
                        res.put("id", rs.getInt("user_id"));
                        res.put("username", rs.getString("username"));
                        res.put("fullName", rs.getString("full_name"));
                        res.put("role", rs.getString("role"));
                        sendJson(ex, 200, gson.toJson(res));
                        return;
                    }
                }
            }
            sendText(ex, 401, "Invalid username or password");
        } catch (Exception e) {
            sendText(ex, 400, e.getMessage() != null ? e.getMessage() : "Error");
        }
    }

    
    private static boolean isAdmin(HttpExchange ex) {
        String role = ex.getRequestHeaders().getFirst("X-User-Role");
        return role == null || "ADMIN".equalsIgnoreCase(role);
    }

    private static boolean handleCors(HttpExchange ex) throws IOException {
        ex.getResponseHeaders().add("Access-Control-Allow-Origin", "*");
        ex.getResponseHeaders().add("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
        ex.getResponseHeaders().add("Access-Control-Allow-Headers", "Content-Type, X-User-Role");
        if ("OPTIONS".equalsIgnoreCase(ex.getRequestMethod())) {
            ex.sendResponseHeaders(204, -1);
            return true;
        }
        return false;
    }

    private static int extractId(String path) {
        String[] parts = path.split("/");
        return Integer.parseInt(parts[parts.length - 1]);
    }

    private static String readBody(HttpExchange ex) throws IOException {
        try (InputStream is = ex.getRequestBody()) {
            return new String(is.readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    private static void sendJson(HttpExchange ex, int status, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", "application/json; charset=UTF-8");
        ex.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = ex.getResponseBody()) {
            os.write(bytes);
        }
    }

    private static void sendText(HttpExchange ex, int status, String text) throws IOException {
        byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", "text/plain; charset=UTF-8");
        ex.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = ex.getResponseBody()) {
            os.write(bytes);
        }
    }

    private static void sendEmpty(HttpExchange ex, int status) throws IOException {
        ex.sendResponseHeaders(status, -1);
    }

    private static String getString(JsonObject obj, String key, String def) {
        return (obj.has(key) && !obj.get(key).isJsonNull()) ? obj.get(key).getAsString() : def;
    }

    private static double getDouble(JsonObject obj, String key, double def) {
        return (obj.has(key) && !obj.get(key).isJsonNull()) ? obj.get(key).getAsDouble() : def;
    }

    private static int getInt(JsonObject obj, String key, int def) {
        return (obj.has(key) && !obj.get(key).isJsonNull()) ? obj.get(key).getAsInt() : def;
    }
}
