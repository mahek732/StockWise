package com.stockwise.model;

public class Product {

    // Private fields (Encapsulation: data hiding)
    private int productId;
    private String productName;
    private String category;
    private double price;
    private int quantity;
    private int minimumStockLevel;

    // Constructor for creating a new product (before DB assigns an ID)
    public Product(String productName, String category, double price, int quantity, int minimumStockLevel) {
        this.productName = productName;
        this.category = category;
        setPrice(price);
        if (quantity < 0) {
            throw new IllegalArgumentException("Initial quantity cannot be negative.");
        }
        this.quantity = quantity;
        setMinimumStockLevel(minimumStockLevel);
    }

    // Constructor for loading an existing product from MySQL
    public Product(int productId, String productName, String category, double price, int quantity, int minimumStockLevel) {
        this(productName, category, price, quantity, minimumStockLevel);
        this.productId = productId;
    }

    // Getters
    public int getProductId() {
        return productId;
    }

    public String getProductName() {
        return productName;
    }

    public String getCategory() {
        return category;
    }

    public double getPrice() {
        return price;
    }

    public int getQuantity() {
        return quantity;
    }

    public int getMinimumStockLevel() {
        return minimumStockLevel;
    }

    // Controlled Setters with Validation
    public void setProductId(int productId) {
        this.productId = productId;
    }

    public void setProductName(String productName) {
        if (productName == null || productName.trim().isEmpty()) {
            throw new IllegalArgumentException("Product name cannot be empty.");
        }
        this.productName = productName.trim();
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public void setPrice(double price) {
        if (price < 0) {
            throw new IllegalArgumentException("Price cannot be negative.");
        }
        this.price = price;
    }

    public void setMinimumStockLevel(int minimumStockLevel) {
        if (minimumStockLevel < 0) {
            throw new IllegalArgumentException("Minimum stock level cannot be negative.");
        }
        this.minimumStockLevel = minimumStockLevel;
    }

    // Controlled Stock Operations (Encapsulation of business rules)
    public void addStock(int amount) {
        if (amount <= 0) {
            throw new IllegalArgumentException("Purchase quantity must be greater than zero.");
        }
        this.quantity += amount;
    }

    public void reduceStock(int amount) {
        if (amount <= 0) {
            throw new IllegalArgumentException("Sale quantity must be greater than zero.");
        }
        if (amount > this.quantity) {
            throw new IllegalArgumentException(
                "Insufficient stock. Only " + this.quantity + " units available."
            );
        }
        this.quantity -= amount;
    }

    // Low-Stock & Out-of-Stock Identification
    public boolean isOutOfStock() {
        return this.quantity == 0;
    }

    public boolean isLowStock() {
        return this.quantity > 0 && this.quantity <= this.minimumStockLevel;
    }

    @Override
    public String toString() {
        return productName + " (ID: " + productId + ", Stock: " + quantity + ")";
    }
}