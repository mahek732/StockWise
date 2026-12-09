package com.stockwise.db;

import com.stockwise.model.Purchase;
import com.stockwise.model.PurchaseItem;
import java.sql.*;
import java.util.ArrayList;
import java.util.List;

public class PurchaseDAO {

    // Save a purchase, its items, and increase product stock inside a single transaction
    public boolean recordPurchase(Purchase purchase) throws SQLException {
        if (purchase == null || purchase.getItems().isEmpty()) {
            throw new IllegalArgumentException("Purchase must contain at least one item.");
        }

        String insertPurchaseSql = "INSERT INTO purchases (supplier_id, purchase_date, total_amount) VALUES (?, ?, ?)";
        String insertItemSql = "INSERT INTO purchase_items (purchase_id, product_id, quantity, purchase_price) VALUES (?, ?, ?, ?)";
        String updateStockSql = "UPDATE products SET quantity = quantity + ? WHERE product_id = ?";

        Connection conn = null;
        try {
            conn = DBConnection.getConnection();
            conn.setAutoCommit(false); // Start transaction

            // 1. Insert into purchases table
            int generatedPurchaseId;
            try (PreparedStatement purchaseStmt = conn.prepareStatement(insertPurchaseSql, Statement.RETURN_GENERATED_KEYS)) {
                purchaseStmt.setInt(1, purchase.getSupplier().getSupplierId());
                purchaseStmt.setTimestamp(2, Timestamp.valueOf(purchase.getPurchaseDate()));
                purchaseStmt.setDouble(3, purchase.getTotalAmount());
                purchaseStmt.executeUpdate();

                try (ResultSet keys = purchaseStmt.getGeneratedKeys()) {
                    if (keys.next()) {
                        generatedPurchaseId = keys.getInt(1);
                        purchase.setPurchaseId(generatedPurchaseId);
                    } else {
                        throw new SQLException("Failed to retrieve generated purchase ID.");
                    }
                }
            }

            // 2. Insert each PurchaseItem and increase product stock
            try (PreparedStatement itemStmt = conn.prepareStatement(insertItemSql);
                 PreparedStatement stockStmt = conn.prepareStatement(updateStockSql)) {

                for (PurchaseItem item : purchase.getItems()) {
                    // Save purchase item record
                    itemStmt.setInt(1, generatedPurchaseId);
                    itemStmt.setInt(2, item.getProduct().getProductId());
                    itemStmt.setInt(3, item.getQuantity());
                    itemStmt.setDouble(4, item.getPurchasePrice());
                    itemStmt.addBatch();

                    // Increase stock in database
                    stockStmt.setInt(1, item.getQuantity());
                    stockStmt.setInt(2, item.getProduct().getProductId());
                    stockStmt.addBatch();

                    // Update encapsulated in-memory Product object
                    item.getProduct().addStock(item.getQuantity());
                }

                itemStmt.executeBatch();
                stockStmt.executeBatch();
            }

            conn.commit(); // Commit all changes together
            return true;

        } catch (SQLException | RuntimeException e) {
            if (conn != null) {
                conn.rollback(); // Undo everything if any step fails
            }
            throw e;
        } finally {
            if (conn != null) {
                conn.setAutoCommit(true);
                conn.close();
            }
        }
    }

    // Retrieve purchase history summary rows for display in GUI tables
    public List<String[]> getPurchaseHistory() throws SQLException {
        List<String[]> history = new ArrayList<>();
        String sql = "SELECT p.purchase_id, s.supplier_name, p.purchase_date, p.total_amount " +
                     "FROM purchases p JOIN suppliers s ON p.supplier_id = s.supplier_id " +
                     "ORDER BY p.purchase_id DESC";

        try (Connection conn = DBConnection.getConnection();
             Statement stmt = conn.createStatement();
             ResultSet rs = stmt.executeQuery(sql)) {

            while (rs.next()) {
                history.add(new String[]{
                    String.valueOf(rs.getInt("purchase_id")),
                    rs.getString("supplier_name"),
                    rs.getTimestamp("purchase_date").toString(),
                    String.format("%.2f", rs.getDouble("total_amount"))
                });
            }
        }
        return history;
    }
}