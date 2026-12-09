package com.stockwise.model;

public class SaleItem {

    private int saleItemId;
    private Product product; // Composition: SaleItem HAS-A Product
    private int quantity;
    private double sellingPrice;

    public SaleItem(Product product, int quantity) {
        if (product == null) {
            throw new IllegalArgumentException("Product cannot be null.");
        }
        if (quantity <= 0) {
            throw new IllegalArgumentException("Sale quantity must be greater than zero.");
        }
        if (quantity > product.getQuantity()) {
            throw new IllegalArgumentException(
                "Insufficient stock for " + product.getProductName() +
                ". Only " + product.getQuantity() + " units available."
            );
        }
        this.product = product;
        this.quantity = quantity;
        this.sellingPrice = product.getPrice();
    }

    public int getSaleItemId() {
        return saleItemId;
    }

    public void setSaleItemId(int saleItemId) {
        this.saleItemId = saleItemId;
    }

    public Product getProduct() {
        return product;
    }

    public int getQuantity() {
        return quantity;
    }

    public double getSellingPrice() {
        return sellingPrice;
    }

    public double getSubtotal() {
        return quantity * sellingPrice;
    }
}