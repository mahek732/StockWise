package com.stockwise.model;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

public class Purchase {

    private int purchaseId;
    private Supplier supplier; // Composition: Purchase HAS-A Supplier
    private LocalDateTime purchaseDate;
    private List<PurchaseItem> items; // Collection + Composition: Purchase HAS-MANY PurchaseItems

    public Purchase(Supplier supplier) {
        if (supplier == null) {
            throw new IllegalArgumentException("Supplier cannot be null.");
        }
        this.supplier = supplier;
        this.purchaseDate = LocalDateTime.now();
        this.items = new ArrayList<>();
    }

    public void addItem(PurchaseItem item) {
        if (item != null) {
            this.items.add(item);
        }
    }

    public double getTotalAmount() {
        double total = 0.0;
        for (PurchaseItem item : items) {
            total += item.getSubtotal();
        }
        return total;
    }

    public int getPurchaseId() {
        return purchaseId;
    }

    public void setPurchaseId(int purchaseId) {
        this.purchaseId = purchaseId;
    }

    public Supplier getSupplier() {
        return supplier;
    }

    public LocalDateTime getPurchaseDate() {
        return purchaseDate;
    }

    public void setPurchaseDate(LocalDateTime purchaseDate) {
        this.purchaseDate = purchaseDate;
    }

    public List<PurchaseItem> getItems() {
        return items;
    }
}
