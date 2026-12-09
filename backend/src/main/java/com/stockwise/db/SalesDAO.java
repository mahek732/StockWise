package com.stockwise.db;

import com.stockwise.model.Bill;
import com.stockwise.model.Sale;
import com.stockwise.model.SaleItem;
import java.sql.*;
import java.util.ArrayList;
import java.util.List;

public class SalesDAO {

    // Process a complete sale, reduce stock, save bill, and return the generated Bill
    public Bill processSale(Sale sale) throws SQLException {
        if (sale == null || sale.getItems().isEmpty()) {
            throw new IllegalArgumentException("Sale must contain at least one item.");
        }

        String checkStockSql = "SELECT quantity, product_name FROM products WHERE product_id = ?";
        String insertSaleSql = "INSERT INTO sales (sale_date, total_amount) VALUES (?, ?)";
        String insertItemSql = "INSERT INTO sale_items (sale_id, product_id, quantity, selling_price) VALUES (?, ?, ?, ?)";
        String updateStockSql = "UPDATE products SET quantity = quantity - ? WHERE product_id = ?";
        String insertBillSql = "INSERT INTO bills (sale_id, bill_date, total_amount) VALUES (?, ?, ?)";

        Connection conn = null;
        try {
            conn = DBConnection.getConnection();
            conn.setAutoCommit(false); // Start transaction

            // 1. Re-verify live database stock for every item before making any changes
            try (PreparedStatement checkStmt = conn.prepareStatement(checkStockSql)) {
                for (SaleItem item : sale.getItems()) {
                    checkStmt.setInt(1, item.getProduct().getProductId());
                    try (ResultSet rs = checkStmt.executeQuery()) {
                        if (!rs.next()) {
                            throw new IllegalArgumentException("Product not found in database.");
                        }
                        int dbStock = rs.getInt("quantity");
                        String name = rs.getString("product_name");
                        if (item.getQuantity() > dbStock) {
                            throw new IllegalArgumentException(
                                "Insufficient stock for " + name + ". Only " + dbStock + " units available."
                            );
                        }
                    }
                }
            }

            // 2. Insert into sales table
            int generatedSaleId;
            try (PreparedStatement saleStmt = conn.prepareStatement(insertSaleSql, Statement.RETURN_GENERATED_KEYS)) {
                saleStmt.setTimestamp(1, Timestamp.valueOf(sale.getSaleDate()));
                saleStmt.setDouble(2, sale.getTotalAmount());
                saleStmt.executeUpdate();

                try (ResultSet keys = saleStmt.getGeneratedKeys()) {
                    if (keys.next()) {
                        generatedSaleId = keys.getInt(1);
                        sale.setSaleId(generatedSaleId);
                    } else {
                        throw new SQLException("Failed to retrieve generated sale ID.");
                    }
                }
            }

            // 3. Insert sale_items and reduce product stock
            try (PreparedStatement itemStmt = conn.prepareStatement(insertItemSql);
                 PreparedStatement stockStmt = conn.prepareStatement(updateStockSql)) {

                for (SaleItem item : sale.getItems()) {
                    itemStmt.setInt(1, generatedSaleId);
                    itemStmt.setInt(2, item.getProduct().getProductId());
                    itemStmt.setInt(3, item.getQuantity());
                    itemStmt.setDouble(4, item.getSellingPrice());
                    itemStmt.addBatch();

                    stockStmt.setInt(1, item.getQuantity());
                    stockStmt.setInt(2, item.getProduct().getProductId());
                    stockStmt.addBatch();

                    // Update encapsulated Product object in memory
                    item.getProduct().reduceStock(item.getQuantity());
                }

                itemStmt.executeBatch();
                stockStmt.executeBatch();
            }

            // 4. Generate and save Bill (Composition: Sale HAS-A Bill)
            Bill bill = new Bill(generatedSaleId, sale.getItems(), sale.getTotalAmount());
            try (PreparedStatement billStmt = conn.prepareStatement(insertBillSql, Statement.RETURN_GENERATED_KEYS)) {
                billStmt.setInt(1, generatedSaleId);
                billStmt.setTimestamp(2, Timestamp.valueOf(bill.getBillDate()));
                billStmt.setDouble(3, bill.getTotalAmount());
                billStmt.executeUpdate();

                try (ResultSet keys = billStmt.getGeneratedKeys()) {
                    if (keys.next()) {
                        bill.setBillId(keys.getInt(1));
                    }
                }
            }

            sale.setBill(bill);
            conn.commit(); // Commit sale, items, stock deduction, and bill together
            return bill;

        } catch (SQLException | RuntimeException e) {
            if (conn != null) {
                conn.rollback(); // Undo everything if stock was insufficient or an error occurred
            }
            throw e;
        } finally {
            if (conn != null) {
                conn.setAutoCommit(true);
                conn.close();
            }
        }
    }

    // Retrieve sales history summary rows for GUI display
    public List<String[]> getSalesHistory() throws SQLException {
        List<String[]> history = new ArrayList<>();
        String sql = "SELECT s.sale_id, b.bill_id, s.sale_date, s.total_amount " +
                     "FROM sales s LEFT JOIN bills b ON s.sale_id = b.sale_id " +
                     "ORDER BY s.sale_id DESC";

        try (Connection conn = DBConnection.getConnection();
             Statement stmt = conn.createStatement();
             ResultSet rs = stmt.executeQuery(sql)) {

            while (rs.next()) {
                history.add(new String[]{
                    String.valueOf(rs.getInt("sale_id")),
                    "BILL-" + rs.getInt("bill_id"),
                    rs.getTimestamp("sale_date").toString(),
                    String.format("%.2f", rs.getDouble("total_amount"))
                });
            }
        }
        return history;
    }
}