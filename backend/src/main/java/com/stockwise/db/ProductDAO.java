package com.stockwise.db;

import com.stockwise.model.Product;
import java.sql.*;
import java.util.ArrayList;
import java.util.List;

public class ProductDAO {

    // 1. Add a new product to MySQL
    public boolean addProduct(Product product) throws SQLException {
        String sql = "INSERT INTO products (product_name, category, price, quantity, minimum_stock_level) VALUES (?, ?, ?, ?, ?)";
        try (Connection conn = DBConnection.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {

            stmt.setString(1, product.getProductName());
            stmt.setString(2, product.getCategory());
            stmt.setDouble(3, product.getPrice());
            stmt.setInt(4, product.getQuantity());
            stmt.setInt(5, product.getMinimumStockLevel());

            int rows = stmt.executeUpdate();
            if (rows > 0) {
                try (ResultSet keys = stmt.getGeneratedKeys()) {
                    if (keys.next()) {
                        product.setProductId(keys.getInt(1));
                    }
                }
                return true;
            }
            return false;
        }
    }

    // 2. Update existing product details
    public boolean updateProduct(Product product) throws SQLException {
        String sql = "UPDATE products SET product_name = ?, category = ?, price = ?, quantity = ?, minimum_stock_level = ? WHERE product_id = ?";
        try (Connection conn = DBConnection.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {

            stmt.setString(1, product.getProductName());
            stmt.setString(2, product.getCategory());
            stmt.setDouble(3, product.getPrice());
            stmt.setInt(4, product.getQuantity());
            stmt.setInt(5, product.getMinimumStockLevel());
            stmt.setInt(6, product.getProductId());

            return stmt.executeUpdate() > 0;
        }
    }

    // 3. Delete a product by ID
    public boolean deleteProduct(int productId) throws SQLException {
        String sql = "DELETE FROM products WHERE product_id = ?";
        try (Connection conn = DBConnection.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {

            stmt.setInt(1, productId);
            return stmt.executeUpdate() > 0;
        }
    }

    // 4. Retrieve all products into an ArrayList (Collections)
    public List<Product> getAllProducts() throws SQLException {
        List<Product> productList = new ArrayList<>();
        String sql = "SELECT * FROM products ORDER BY product_id ASC";

        try (Connection conn = DBConnection.getConnection();
             Statement stmt = conn.createStatement();
             ResultSet rs = stmt.executeQuery(sql)) {

            while (rs.next()) {
                productList.add(mapRowToProduct(rs));
            }
        }
        return productList;
    }

    // 5. Search products by name or ID
    public List<Product> searchProducts(String keyword) throws SQLException {
        List<Product> results = new ArrayList<>();
        String sql = "SELECT * FROM products WHERE product_name LIKE ? OR CAST(product_id AS CHAR) = ?";

        try (Connection conn = DBConnection.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {

            stmt.setString(1, "%" + keyword.trim() + "%");
            stmt.setString(2, keyword.trim());

            try (ResultSet rs = stmt.executeQuery()) {
                while (rs.next()) {
                    results.add(mapRowToProduct(rs));
                }
            }
        }
        return results;
    }

    // 6. Get low-stock products (quantity > 0 and quantity <= minimum_stock_level)
    public List<Product> getLowStockProducts() throws SQLException {
        List<Product> lowStockList = new ArrayList<>();
        String sql = "SELECT * FROM products WHERE quantity > 0 AND quantity <= minimum_stock_level ORDER BY quantity ASC";

        try (Connection conn = DBConnection.getConnection();
             Statement stmt = conn.createStatement();
             ResultSet rs = stmt.executeQuery(sql)) {

            while (rs.next()) {
                lowStockList.add(mapRowToProduct(rs));
            }
        }
        return lowStockList;
    }

    // 7. Get completely out-of-stock products (quantity == 0)
    public List<Product> getOutOfStockProducts() throws SQLException {
        List<Product> outOfStockList = new ArrayList<>();
        String sql = "SELECT * FROM products WHERE quantity = 0 ORDER BY product_name ASC";

        try (Connection conn = DBConnection.getConnection();
             Statement stmt = conn.createStatement();
             ResultSet rs = stmt.executeQuery(sql)) {

            while (rs.next()) {
                outOfStockList.add(mapRowToProduct(rs));
            }
        }
        return outOfStockList;
    }

    // Helper method to convert a database row into a Product object
    private Product mapRowToProduct(ResultSet rs) throws SQLException {
        return new Product(
            rs.getInt("product_id"),
            rs.getString("product_name"),
            rs.getString("category"),
            rs.getDouble("price"),
            rs.getInt("quantity"),
            rs.getInt("minimum_stock_level")
        );
    }
}