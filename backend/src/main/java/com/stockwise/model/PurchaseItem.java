package com.stockwise.model;

public class PurchaseItem {

    private int purchaseItemId;
    private Product product; // Composition: PurchaseItem HAS-A Product
    private int quantity;
    private double purchasePrice;

    public PurchaseItem(Product product, int quantity, double purchasePrice) {
        if (product == null) {
            throw new IllegalArgumentException("Product cannot be null.");
        }
        if (quantity <= 0) {
            throw new IllegalArgumentException("Purchase quantity must be greater than zero.");
        }
        if (purchasePrice < 0) {
            throw new IllegalArgumentException("Purchase price cannot be negative.");
        }
        this.product = product;
        this.quantity = quantity;
        this.purchasePrice = purchasePrice;
    }

    public int getPurchaseItemId() {
        return purchaseItemId;
    }

    public void setPurchaseItemId(int purchaseItemId) {
        this.purchaseItemId = purchaseItemId;
    }

    public Product getProduct() {
        return product;
    }

    public int getQuantity() {
        return quantity;
    }

    public double getPurchasePrice() {
        return purchasePrice;
    }

    public double getSubtotal() {
        return quantity * purchasePrice;
    }
}